import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('health')
@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @ApiOperation({ summary: 'Default Hello World route' })
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('health')
  @ApiOperation({ summary: 'Healthcheck endpoint' })
  getHealth(): Record<string, any> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'immutable-ledger-backend'
    };
  }
}
