import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { MessagingModule } from '../messaging/messaging.module.js';
import { UserController } from './controllers/user.controller.js';
import { CreateUserService } from './services/create-user.service.js';
import { GetUsersService } from './services/get-users.service.js';
import { GetUsersSummaryService } from './services/get-users-summary.service.js';
import { GetEmployeesSummaryService } from './services/get-employees-summary.service.js';
import { GetUserService } from './services/get-user.service.js';
import { UpdateUserService } from './services/update-user.service.js';
import { UpdateUserStatusService } from './services/update-user-status.service.js';
import { DeleteUserService } from './services/delete-user.service.js';
import { RestoreUserService } from './services/restore-user.service.js';

@Module({
  imports: [DatabaseModule, AuthModule, MessagingModule],
  controllers: [UserController],
  providers: [
    CreateUserService,
    GetUsersService,
    GetUsersSummaryService,
    GetEmployeesSummaryService,
    GetUserService,
    UpdateUserService,
    UpdateUserStatusService,
    DeleteUserService,
    RestoreUserService,
  ],
})
export class UsersModule {}
