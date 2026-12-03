import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { MyDashboard } from '@makhzan/shared';
import type { AuthenticatedUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { MeService } from './me.service.js';

@ApiTags('me')
@ApiBearerAuth('access-token')
@Controller('me')
export class MeController {
  constructor(private readonly me: MeService) {}

  @Get('dashboard')
  @ApiOperation({ summary: "The caller's own businesses and document status" })
  dashboard(@CurrentUser() user: AuthenticatedUser): Promise<MyDashboard> {
    return this.me.dashboard(user.id);
  }
}
