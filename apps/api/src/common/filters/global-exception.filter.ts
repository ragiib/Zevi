import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { ZodError } from 'zod';
import { PinoLoggerService } from '../../logging/pino-logger.service';
import { getRequestId } from '../../logging/request-context';
import type { RequestWithId } from '../../logging/request-id.middleware';

export interface ErrorResponseBody {
  code: string;
  message: string;
  requestId: string;
  details?: unknown;
}

const STATUS_TO_CODE: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.TOO_MANY_REQUESTS]: 'RATE_LIMITED',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: PinoLoggerService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();
    const requestId = request.requestId ?? getRequestId() ?? 'unknown';

    if (exception instanceof ZodError) {
      const body: ErrorResponseBody = {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        requestId,
        details: exception.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
          code: issue.code,
        })),
      };
      response.status(HttpStatus.BAD_REQUEST).json(body);
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const rawResponse = exception.getResponse();

      let code = STATUS_TO_CODE[status] ?? 'HTTP_ERROR';
      let message = exception.message;
      let details: unknown;

      if (typeof rawResponse === 'object' && rawResponse !== null) {
        const obj = rawResponse as Record<string, unknown>;
        if (typeof obj['code'] === 'string') {
          code = obj['code'];
        }
        if (typeof obj['message'] === 'string') {
          message = obj['message'];
        } else if (Array.isArray(obj['message'])) {
          message = obj['message'].map(String).join('; ');
        }
        if ('details' in obj && obj['details'] !== undefined) {
          details = obj['details'];
        }
      } else if (typeof rawResponse === 'string') {
        message = rawResponse;
      }

      const body: ErrorResponseBody = {
        code,
        message,
        requestId,
        ...(details !== undefined ? { details } : {}),
      };
      response.status(status).json(body);
      return;
    }

    const errorName = exception instanceof Error ? exception.name : 'UnknownError';
    const errorMessage = exception instanceof Error ? exception.message : String(exception);
    this.logger.error(
      {
        event: 'http.unhandled_exception',
        errorName,
        errorMessage,
      },
      undefined,
      'GlobalExceptionFilter',
    );

    const body: ErrorResponseBody = {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      requestId,
    };
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }
}
