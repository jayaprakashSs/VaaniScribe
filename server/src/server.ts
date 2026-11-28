import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { disconnectPrisma, getPrismaClient } from './lib/prisma.js';
import { attachSttWebSocketServer } from './modules/stt/stt.ws.js';
import { buildDemoSeedRecords } from './modules/transcriptions/demo-seed.js';
import { InMemoryTranscriptionRepository } from './modules/transcriptions/transcriptions.memory-repo.js';
import {
  type ITranscriptionRepository,
  PrismaTranscriptionRepository,
} from './modules/transcriptions/transcriptions.repository.js';

async function bootstrap(): Promise<void> {
  let repository: ITranscriptionRepository;
  let databaseMode: 'postgresql' | 'in-memory' = 'postgresql';

  if (env.ALLOW_IN_MEMORY_DB && !env.DATABASE_URL) {
    logger.warn('ALLOW_IN_MEMORY_DB=true without DATABASE_URL; using in-memory repository with demo notes');
    repository = new InMemoryTranscriptionRepository(buildDemoSeedRecords());
    databaseMode = 'in-memory';
  } else {
    const prisma = getPrismaClient();
    const prismaRepo = new PrismaTranscriptionRepository(prisma);
    try {
      await prismaRepo.ping();
      repository = prismaRepo;
      databaseMode = 'postgresql';
      logger.info('Connected to PostgreSQL via Prisma');
    } catch (error) {
      if (env.ALLOW_IN_MEMORY_DB) {
        logger.warn(
          { error },
          'PostgreSQL unreachable and ALLOW_IN_MEMORY_DB=true; falling back to in-memory repository with demo notes',
        );
        repository = new InMemoryTranscriptionRepository(buildDemoSeedRecords());
        databaseMode = 'in-memory';
      } else {
        throw error;
      }
    }
  }

  const app = createApp({ repository, databaseMode });
  const server = http.createServer(app);
  const wss = attachSttWebSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT, databaseMode }, 'VaaniScribe server listening');
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    wss.close();
    server.close(async () => {
      await disconnectPrisma();
      logger.info('Server closed cleanly');
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, 'Unhandled promise rejection');
});

process.on('uncaughtException', (error) => {
  logger.fatal({ error }, 'Uncaught exception; shutting down');
  process.exit(1);
});

void bootstrap().catch((error) => {
  logger.fatal({ error }, 'Failed to start server');
  process.exit(1);
});
