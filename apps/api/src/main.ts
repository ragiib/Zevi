import 'reflect-metadata';
import { createConfiguredApp } from './bootstrap';
import { AppConfigService } from './config/app-config.service';
import { PinoLoggerService } from './logging/pino-logger.service';

async function bootstrap(): Promise<void> {
  const app = await createConfiguredApp();
  const config = app.get(AppConfigService);
  const logger = app.get(PinoLoggerService);

  await app.listen(config.port);
  logger.log({ event: 'server.listening', port: config.port, prefix: '/v1' }, 'Main');
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Fatal API startup error: ${message}\n`);
  process.exit(1);
});
