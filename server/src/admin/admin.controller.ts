import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ACCESS_COOKIE } from '../auth/auth.cookies.js';
import type { AuthUser } from '../auth/auth.types.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { Roles, RolesGuard } from '../auth/roles.guard.js';
import { AdminService } from './admin.service.js';
import { CreateStaffInviteDto, FindStaffQuery } from './dto/staff.dto.js';
import { FindUsersQuery } from './dto/find-users.query.js';
import { UpdateRoleDto } from './dto/update-role.dto.js';

@ApiTags('admin')
@ApiCookieAuth(ACCESS_COOKIE)
@ApiUnauthorizedResponse({ description: 'Не вошёл' })
@ApiForbiddenResponse({ description: 'Не администратор' })
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('users')
  users(@Query() query: FindUsersQuery) {
    return this.admin.users(query);
  }

  // Сборщики или курьеры и их приглашения — для страниц «Склад» и «Доставка»
  @Get('staff')
  staff(@Query() query: FindStaffQuery) {
    return this.admin.staff(query.role);
  }

  // Ответ содержит token — единственный раз, когда его видно: из него клиент собирает ссылку
  @Post('staff/invites')
  inviteStaff(@Body() dto: CreateStaffInviteDto) {
    return this.admin.inviteStaff(dto);
  }

  @Post('staff/invites/:id/renew')
  renewInvite(@Param('id', ParseIntPipe) id: number) {
    return this.admin.renewInvite(id);
  }

  // Страница сотрудника: роль, когда заходил, ждёт ли новый пароль
  @Get('staff/:id')
  staffMember(@Param('id', ParseIntPipe) id: number) {
    return this.admin.staffMember(id);
  }

  // Ответ — token для ссылки /reset/<token>: пароль администратор не узнаёт, его задаёт сотрудник
  @Post('staff/:id/password-reset')
  resetStaffPassword(@Param('id', ParseIntPipe) id: number) {
    return this.admin.resetStaffPassword(id);
  }

  @Delete('staff/invites/:id')
  @HttpCode(204)
  revokeInvite(@Param('id', ParseIntPipe) id: number) {
    return this.admin.revokeInvite(id);
  }

  @Patch('users/:id/role')
  updateRole(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admin.updateRole(id, dto.role, user);
  }
}
