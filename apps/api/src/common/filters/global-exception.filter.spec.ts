import { ArgumentsHost, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { z } from 'zod';
import { PinoLoggerService } from '../../logging/pino-logger.service';
import { GlobalExceptionFilter } from './global-exception.filter';

describe('GlobalExceptionFilter', () => {
  const mockLogger = {
    error: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    verbose: jest.fn(),
    fatal: jest.fn(),
  } as unknown as PinoLoggerService;

  const filter = new GlobalExceptionFilter(mockLogger);

  function createMockHost(requestId = 'req-test-1'): {
    host: ArgumentsHost;
    statusMock: jest.Mock;
    jsonMock: jest.Mock;
  } {
    const jsonMock = jest.fn();
    const statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: statusMock }),
        getRequest: () => ({ requestId }),
      }),
    } as unknown as ArgumentsHost;
    return { host, statusMock, jsonMock };
  }

  it('maps ZodError to 400 VALIDATION_ERROR with field details', () => {
    const schema = z.object({ port: z.number().int().positive() });
    const parsed = schema.safeParse({ port: -1 });
    expect(parsed.success).toBe(false);
    if (parsed.success) {
      return;
    }

    const { host, statusMock, jsonMock } = createMockHost('req-zod');
    filter.catch(parsed.error, host);

    expect(statusMock).toHaveBeenCalledWith(400);
    expect(jsonMock).toHaveBeenCalledWith({
      code: 'VALIDATION_ERROR',
      message: 'Validation failed',
      requestId: 'req-zod',
      details: [
        expect.objectContaining({
          path: 'port',
        }),
      ],
    });
  });

  it('maps HttpException cleanly without stack traces', () => {
    const { host, statusMock, jsonMock } = createMockHost('req-503');
    filter.catch(
      new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database down',
      }),
      host,
    );

    expect(statusMock).toHaveBeenCalledWith(503);
    expect(jsonMock).toHaveBeenCalledWith({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database down',
      requestId: 'req-503',
    });

    const notFound = createMockHost('req-404');
    filter.catch(new NotFoundException('Missing resource'), notFound.host);
    expect(notFound.statusMock).toHaveBeenCalledWith(404);
    expect(notFound.jsonMock).toHaveBeenCalledWith({
      code: 'NOT_FOUND',
      message: 'Missing resource',
      requestId: 'req-404',
    });
  });

  it('masks unexpected errors as 500 INTERNAL_ERROR without leaking stack traces', () => {
    const { host, statusMock, jsonMock } = createMockHost('req-500');
    filter.catch(new Error('sensitive internal detail'), host);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      requestId: 'req-500',
    });
  });
});
