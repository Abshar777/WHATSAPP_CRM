import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../lib/errors';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res
      .status(err.statusCode)
      .json({ statusCode: err.statusCode, message: err.message, ...(err.code ? { code: err.code } : {}) });
    return;
  }
  console.error('[unhandled]', err);
  res.status(500).json({ statusCode: 500, message: 'Internal server error' });
}
