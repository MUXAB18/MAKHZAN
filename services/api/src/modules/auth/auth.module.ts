import { Module } from '@nestjs/common';
import { AccountTokensService } from './account-tokens.service.js';
import { AuthController } from './auth.controller.js';
import { AuthMailer } from './auth-mailer.service.js';
import { AuthService } from './auth.service.js';
import { JwtAuthGuard } from './guards/jwt-auth.guard.js';
import { AuthorizationGuard } from './guards/authorization.guard.js';
import { PasswordService } from './password.service.js';
import { SessionsService } from './sessions.service.js';
import { TokenService } from './token.service.js';

@Module({
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthMailer,
    AccountTokensService,
    PasswordService,
    SessionsService,
    TokenService,
    JwtAuthGuard,
    AuthorizationGuard,
  ],
  exports: [JwtAuthGuard, AuthorizationGuard, SessionsService, TokenService],
})
export class AuthModule {}
