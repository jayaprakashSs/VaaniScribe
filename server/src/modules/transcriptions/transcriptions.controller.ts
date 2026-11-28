import type { Request, Response } from 'express';
import type {
  BulkDeleteDto,
  CreateTranscriptionDto,
  ListTranscriptionsQuery,
  UpdateTranscriptionDto,
} from './transcriptions.schema.js';
import type { TranscriptionsService } from './transcriptions.service.js';

export class TranscriptionsController {
  constructor(private readonly service: TranscriptionsService) {}

  list = async (_req: Request, res: Response): Promise<void> => {
    const query = res.locals['validatedQuery'] as ListTranscriptionsQuery;
    const result = await this.service.list(query);
    res.status(200).json({
      success: true,
      data: result.items,
      meta: {
        ...result.meta,
        stats: result.stats,
      },
    });
  };

  getStats = async (_req: Request, res: Response): Promise<void> => {
    const stats = await this.service.getStats();
    res.status(200).json({
      success: true,
      data: stats,
    });
  };

  getById = async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validatedParams'] as { id: string };
    const record = await this.service.getById(id);
    res.status(200).json({
      success: true,
      data: record,
    });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const dto = req.body as CreateTranscriptionDto;
    const created = await this.service.create(dto);
    res.status(201).json({
      success: true,
      data: created,
    });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validatedParams'] as { id: string };
    const dto = req.body as UpdateTranscriptionDto;
    const updated = await this.service.update(id, dto);
    res.status(200).json({
      success: true,
      data: updated,
    });
  };

  delete = async (_req: Request, res: Response): Promise<void> => {
    const { id } = res.locals['validatedParams'] as { id: string };
    await this.service.delete(id);
    res.status(204).send();
  };

  bulkDelete = async (req: Request, res: Response): Promise<void> => {
    const { ids } = req.body as BulkDeleteDto;
    const result = await this.service.bulkDelete(ids);
    res.status(200).json({
      success: true,
      data: result,
    });
  };
}
