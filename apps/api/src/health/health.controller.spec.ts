import { INestApplication } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import helmet from 'helmet';
import request from 'supertest';
import { GlobalExceptionFilter } from '../common/filters/global-exception.filter';
import { AppConfigService } from '../config/app-config.service';
import { PinoLoggerService } from '../logging/pino-logger.service';
import { RequestIdMiddleware } from '../logging/request-id.middleware';
import { PrismaService } from '../prisma/prisma.service';
import { HealthController } from './health.controller';

describe('HealthController (unit HTTP plumbing)', () => {
  let app: INestApplication;
  let queryRawMock: jest.Mock;

  beforeAll(async () => {
    queryRawMock = jest.fn();
    const mockConfig = {
      nodeEnv: 'test',
      logLevel: 'fatal',
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: AppConfigService,
          useValue: mockConfig,
        },
        PinoLoggerService,
        {
          provide: PrismaService,
          useValue: { $queryRaw: queryRawMock },
        },
        {
          provide: APP_FILTER,
          useClass: GlobalExceptionFilter,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    const logger = app.get(PinoLoggerService);
    const requestIdMiddleware = new RequestIdMiddleware(logger);
    app.use(helmet());
    app.use(requestIdMiddleware.use.bind(requestIdMiddleware));
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('GET /v1/health/live returns 200 with x-request-id and security headers', async () => {
    const res = await request(app.getHttpServer()).get('/v1/health/live').expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.headers['x-request-id']).toBeDefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('GET /v1/health/ready returns 200 when DB + PostGIS respond and 503 when DB fails', async () => {
    queryRawMock
      .mockResolvedValueOnce([{ '?column?': 1 }])
      .mockResolvedValueOnce([{ version: '3.4 USE_GEOS=1' }]);

    const okRes = await request(app.getHttpServer()).get('/v1/health/ready').expect(200);
    expect(okRes.body).toEqual(
      expect.objectContaining({
        status: 'ok',
        database: 'up',
        postgis: '3.4 USE_GEOS=1',
      }),
    );

    queryRawMock.mockRejectedValueOnce(new Error('Connection refused'));
    const failRes = await request(app.getHttpServer())
      .get('/v1/health/ready')
      .set('x-request-id', 'trace-ready-503')
      .expect(503);

    expect(failRes.body).toEqual({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database or PostGIS is not ready',
      requestId: 'trace-ready-503',
    });
  });
});
