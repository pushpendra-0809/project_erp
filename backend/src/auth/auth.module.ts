import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { LoginProtectionService } from './login-protection.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, LoginProtectionService],
  exports: [AuthService, LoginProtectionService],
})
export class AuthModule {}
