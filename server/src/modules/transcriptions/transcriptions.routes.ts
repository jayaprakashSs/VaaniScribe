import { Router } from 'express';
import {
  asyncHandler,
  validateBody,
  validateParams,
  validateQuery,
} from '../../middlewares/validate.js';
import type { TranscriptionsController } from './transcriptions.controller.js';
import {
  bulkDeleteSchema,
  createTranscriptionSchema,
  idParamSchema,
  listTranscriptionsQuerySchema,
  updateTranscriptionSchema,
} from './transcriptions.schema.js';

export function createTranscriptionsRouter(controller: TranscriptionsController): Router {
  const router = Router();

  router.get(
    '/',
    validateQuery(listTranscriptionsQuerySchema),
    asyncHandler(controller.list),
  );

  router.get('/stats', asyncHandler(controller.getStats));

  router.get(
    '/:id',
    validateParams(idParamSchema),
    asyncHandler(controller.getById),
  );

  router.post(
    '/',
    validateBody(createTranscriptionSchema),
    asyncHandler(controller.create),
  );

  router.post(
    '/bulk-delete',
    validateBody(bulkDeleteSchema),
    asyncHandler(controller.bulkDelete),
  );

  router.patch(
    '/:id',
    validateParams(idParamSchema),
    validateBody(updateTranscriptionSchema),
    asyncHandler(controller.update),
  );

  router.delete(
    '/:id',
    validateParams(idParamSchema),
    asyncHandler(controller.delete),
  );

  return router;
}
