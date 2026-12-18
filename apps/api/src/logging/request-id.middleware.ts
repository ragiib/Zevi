import { randomUUID } from 'node:crypto';
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { PinoLoggerService } from './pino-logger.service';
import { runWithRequestContext } from './request-context';

export const REQUEST_ID_HEADER = 'x-request-id';
const SAFE_REQUEST_ID_REGEX = /^[A-Za-z0-9._-]{1,64}$/;

export interface RequestWithId extends Request {
  requestId?: string;
}

@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  constructor(private readonly logger: PinoLoggerService) {}

  use(req: RequestWithId, res: Response, next: NextFunction): void {
    const incomingHeader = req.header(REQUEST_ID_HEADER);
    const requestId =
      incomingHeader && SAFE_REQUEST_ID_REGEX.test(incomingHeader) ? incomingHeader : randomUUID();

    req.requestId = requestId;
    res.setHeader(REQUEST_ID_HEADER, requestId);

    const startTimeNs = process.hrtime.bigint();

    runWithRequestContext({ requestId }, () => {
      res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - startTimeNs) / 1_000_000;
        const pathWithoutQuery = req.originalUrl.split('?')[0] ?? req.originalUrl;
        // Log only safe request metadata; never log bodies, headers, tokens, emails, or phones.
        this.logger.log(
          {
            event: 'http.request.completed',
            method: req.method,
            path: pathWithoutQuery,
            statusCode: res.statusCode,
            durationMs: Math.round(durationMs * 100) / 100,
          },
          'HTTP',
        );
      });

      next();
    });
  }
}
