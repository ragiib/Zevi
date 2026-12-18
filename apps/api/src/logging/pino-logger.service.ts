import { Injectable, LoggerService } from '@nestjs/common';
import pino, { Logger as PinoInstance } from 'pino';
import { AppConfigService } from '../config/app-config.service';
import { getRequestId } from './request-context';

const REDACTED_LOG_PATHS = [
  'password',
  'token',
  'secret',
  'otp',
  'code',
  'authorization',
  'cookie',
  'phone',
  'email',
  '*.password',
  '*.token',
  '*.secret',
  '*.otp',
  '*.code',
  '*.authorization',
  '*.cookie',
  '*.phone',
  '*.email',
];

@Injectable()
export class PinoLoggerService implements LoggerService {
  private readonly logger: PinoInstance;

  constructor(config: AppConfigService) {
    this.logger = pino({
      level: config.logLevel,
      base: {
        service: 'zevi-api',
        env: config.nodeEnv,
      },
      timestamp: pino.stdTimeFunctions.isoTime,
      redact: {
        paths: REDACTED_LOG_PATHS,
        censor: '[REDACTED]',
      },
      mixin() {
        const requestId = getRequestId();
        return requestId ? { requestId } : {};
      },
    });
  }

  log(message: unknown, context?: string): void {
    this.write('info', message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    const payload = this.formatPayload(message, context);
    if (trace) {
      payload.trace = trace;
    }
    this.logger.error(payload);
  }

  warn(message: unknown, context?: string): void {
    this.write('warn', message, context);
  }

  debug(message: unknown, context?: string): void {
    this.write('debug', message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.write('trace', message, context);
  }

  fatal(message: unknown, context?: string): void {
    this.write('fatal', message, context);
  }

  private write(
    level: 'info' | 'warn' | 'debug' | 'trace' | 'fatal',
    message: unknown,
    context?: string,
  ): void {
    const payload = this.formatPayload(message, context);
    this.logger[level](payload);
  }

  private formatPayload(message: unknown, context?: string): Record<string, unknown> {
    if (typeof message === 'object' && message !== null && !Array.isArray(message)) {
      return {
        ...(context ? { context } : {}),
        ...(message as Record<string, unknown>),
      };
    }
    return {
      ...(context ? { context } : {}),
      msg: String(message),
    };
  }
}
