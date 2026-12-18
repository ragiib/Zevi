import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';

interface PostgisRow {
  version: string;
}

@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  getLiveness(): { status: 'ok'; service: string; timestamp: string } {
    return {
      status: 'ok',
      service: 'zevi-api',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async getReadiness(): Promise<{
    status: 'ok';
    database: 'up';
    postgis: string;
    timestamp: string;
  }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      const rows = await this.prisma.$queryRaw<PostgisRow[]>`
        SELECT PostGIS_Version() AS version
      `;
      const postgisVersion = rows[0]?.version;
      if (!postgisVersion) {
        throw new Error('PostGIS extension did not return a version');
      }

      return {
        status: 'ok',
        database: 'up',
        postgis: postgisVersion,
        timestamp: new Date().toISOString(),
      };
    } catch {
      throw new ServiceUnavailableException({
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database or PostGIS is not ready',
      });
    }
  }
}
