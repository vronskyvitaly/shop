import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { hash } from 'bcryptjs';
import {
  createInviteToken,
  createResetToken,
  isStaff,
  type StaffRole,
  unusablePassword,
} from '../auth/staff.js';
import type { AuthUser } from '../auth/auth.types.js';
import { LOW_STOCK } from '../catalog/stock.js';
import { paginate, toPage } from '../common/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateStaffInviteDto } from './dto/staff.dto.js';

// Что администратор видит о приглашении (без хеша токена)
const INVITE_FIELDS = {
  id: true,
  email: true,
  name: true,
  role: true,
  expiresAt: true,
  createdAt: true,
} satisfies Prisma.StaffInviteSelect;
import { FindUsersQuery } from './dto/find-users.query.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const [
      productsCount,
      hiddenCount,
      usersCount,
      ordersByStatus,
      revenue,
      lowStock,
      recentOrders,
      pendingReviews,
    ] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.product.count({ where: { isActive: false } }),
      this.prisma.user.count(),
      this.prisma.order.groupBy({ by: ['status'], _count: true }),
      // Выручка — только по доставленным заказам
      this.prisma.order.aggregate({
        where: { status: 'DELIVERED' },
        _sum: { total: true },
      }),
      this.prisma.product.findMany({
        where: { isActive: true, stock: { lte: LOW_STOCK } },
        orderBy: { stock: 'asc' },
        take: 5,
        select: { id: true, title: true, icon: true, imageUrl: true, stock: true },
      }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { user: { select: { email: true, name: true } } },
      }),
      this.prisma.review.count({ where: { status: 'PENDING' } }),
    ]);
    return {
      productsCount,
      hiddenCount,
      usersCount,
      ordersCount: ordersByStatus.reduce((sum, row) => sum + row._count, 0),
      ordersByStatus: Object.fromEntries(
        ordersByStatus.map((row) => [row.status, row._count]),
      ),
      revenue: revenue._sum.total ?? 0,
      lowStock,
      recentOrders,
      pendingReviews, // отзывы на модерации — счётчик в меню админки
    };
  }

  async users(query: FindUsersQuery) {
    const search = query.search?.trim().toLowerCase();
    const where: Prisma.UserWhereInput = search
      ? { email: { contains: search } }
      : {};
    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { id: 'asc' },
        omit: { password: true },
        include: { _count: { select: { orders: true } } },
        ...paginate(query),
      }),
      this.prisma.user.count({ where }),
    ]);
    return toPage(
      items.map(({ _count, ...user }) => ({
        ...user,
        ordersCount: _count.orders,
      })),
      total,
      query,
    );
  }

  // Сотрудники склада или доставки и ещё не принятые приглашения — для их страницы, новые сверху
  async staff(role: StaffRole) {
    const [members, invites] = await Promise.all([
      this.prisma.user.findMany({
        where: { role },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          email: true,
          name: true,
          createdAt: true,
          // Пароль сброшен, сотрудник ещё не задал новый — до этого срока действует ссылка
          passwordReset: { select: { expiresAt: true } },
          resetRequestedAt: true, // сотрудник просит новый пароль
        },
      }),
      this.prisma.staffInvite.findMany({
        where: { role },
        orderBy: { createdAt: 'desc' },
        select: INVITE_FIELDS,
      }),
    ]);
    return { members, invites };
  }

  // Страница сотрудника в админке: кто он и когда заходил. Цифры работы — у склада и доставки
  async staffMember(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        passwordReset: { select: { expiresAt: true } },
        resetRequestedAt: true,
        // Открытые сессии = устройства, где он сейчас вошёл; последняя — последний вход
        sessions: {
          where: { expiresAt: { gt: new Date() } },
          select: { createdAt: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
    if (!user || !isStaff(user.role))
      throw new NotFoundException('Сотрудник не найден');
    const { sessions, ...member } = user;
    return {
      ...member,
      devices: sessions.length,
      lastLoginAt: sessions[0]?.createdAt ?? null,
    };
  }

  // Приглашение: администратор не знает пароля — сотрудник задаёт его сам по ссылке.
  // Токен возвращаем один раз: в базе только хеш, повторно ссылку не показать — только перевыпустить
  async inviteStaff(dto: CreateStaffInviteDto) {
    // Почта как при регистрации и входе — без приведения регистра, иначе вход не найдёт аккаунт
    const { email } = dto;
    const [user, invite] = await Promise.all([
      this.prisma.user.findUnique({ where: { email }, select: { id: true } }),
      this.prisma.staffInvite.findUnique({
        where: { email },
        select: { id: true },
      }),
    ]);
    // Рабочий аккаунт — отдельный: с личного сотрудник продолжает покупать как обычно
    if (user)
      throw new ConflictException(
        'На эту почту уже есть аккаунт — для работы нужна отдельная почта',
      );
    if (invite)
      throw new ConflictException(
        'На эту почту уже отправлено приглашение — перевыпустите ссылку',
      );

    const { token, tokenHash, expiresAt } = createInviteToken();
    const created = await this.prisma.staffInvite.create({
      data: {
        email,
        name: dto.name.trim(),
        role: dto.role,
        tokenHash,
        expiresAt,
      },
      select: INVITE_FIELDS,
    });
    return { invite: created, token };
  }

  // Новая ссылка взамен потерянной или просроченной: старая перестаёт работать
  async renewInvite(id: number) {
    const { token, tokenHash, expiresAt } = createInviteToken();
    try {
      const invite = await this.prisma.staffInvite.update({
        where: { id },
        data: { tokenHash, expiresAt },
        select: INVITE_FIELDS,
      });
      return { invite, token };
    } catch {
      throw new NotFoundException(
        'Приглашение не найдено — возможно, его уже приняли',
      );
    }
  }

  // Сотрудник забыл пароль (или его надо срочно отключить): старый пароль сразу перестаёт работать,
  // все сессии закрываются, администратор получает одноразовую ссылку — новый пароль сотрудник задаёт сам.
  // Повторный сброс выдаёт новую ссылку, прежняя перестаёт работать
  async resetStaffPassword(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true },
    });
    if (!user) throw new NotFoundException(`Пользователь ${id} не найден`);
    if (!isStaff(user.role))
      throw new BadRequestException(
        'Сбросить пароль можно только сборщику или курьеру',
      );

    const { token, tokenHash, expiresAt } = createResetToken();
    const password = await hash(unusablePassword(), 10);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { password, resetRequestedAt: null },
      }),
      this.prisma.session.deleteMany({ where: { userId: id } }),
      this.prisma.passwordReset.upsert({
        where: { userId: id },
        create: { userId: id, tokenHash, expiresAt },
        update: { tokenHash, expiresAt },
      }),
    ]);
    return { token, expiresAt };
  }

  async revokeInvite(id: number) {
    const { count } = await this.prisma.staffInvite.deleteMany({
      where: { id },
    });
    if (!count) throw new NotFoundException('Приглашение не найдено');
  }

  // Новая роль действует со следующего refresh токенов (роль лежит в access-токене, живёт 15 минут)
  async updateRole(id: number, role: Role, currentUser: AuthUser) {
    // Иначе можно случайно остаться без единого администратора
    if (id === currentUser.id)
      throw new BadRequestException('Нельзя изменить собственную роль');
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, role: true },
    });
    if (!user) throw new NotFoundException(`Пользователь ${id} не найден`);
    if (user.role === 'ADMIN')
      throw new BadRequestException('Роль администратора не меняется');
    return this.prisma.user.update({
      where: { id },
      data: { role },
      omit: { password: true },
    });
  }
}
