import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthUser } from './auth.types.js';

// Сотрудники склада и доставки: работают только на своей доске, покупок не делают
export const STAFF_ROLES = [Role.PICKER, Role.COURIER] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];
export const isStaff = (role: Role): role is StaffRole =>
  (STAFF_ROLES as readonly Role[]).includes(role);

// Корзина, заказы, избранное, адреса, отзывы — для покупателей и администратора.
// Ставится после JwtAuthGuard: @UseGuards(JwtAuthGuard, CustomersOnlyGuard)
@Injectable()
export class CustomersOnlyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const user = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>().user;
    if (user && isStaff(user.role))
      throw new ForbiddenException(
        'Сотрудникам склада и доставки покупки недоступны — войдите с личного аккаунта',
      );
    return true;
  }
}

// ───────── Ссылки для сотрудников: приглашение и сброс пароля ─────────

const HOUR = 60 * 60 * 1000;
export const INVITE_TTL_HOURS = 7 * 24;
// Сброс короче приглашения: пока ссылка жива, войти в аккаунт может любой, у кого она есть
export const RESET_TTL_HOURS = 24;

// Токен уходит в ссылке, в базе — только его хеш: утечка базы не даёт воспользоваться ссылкой
export const hashLinkToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

function createLinkToken(ttlHours: number) {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: hashLinkToken(token),
    expiresAt: new Date(Date.now() + ttlHours * HOUR),
  };
}

export const createInviteToken = () => createLinkToken(INVITE_TTL_HOURS);
export const createResetToken = () => createLinkToken(RESET_TTL_HOURS);

// Пароль-заглушка на время сброса: старый перестаёт работать, а этот никто не знает
export const unusablePassword = () => randomBytes(32).toString('hex');
