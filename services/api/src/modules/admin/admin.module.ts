import { Module } from '@nestjs/common';
import { AdminOpsController } from './admin-ops.controller.js';
import { AdminOpsService } from './admin-ops.service.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

@Module({ controllers: [AdminController, AdminOpsController], providers: [AdminService, AdminOpsService] })
export class AdminModule {}
