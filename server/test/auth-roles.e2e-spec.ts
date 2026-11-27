import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  createTestApp,
  getCookie,
  registerUser,
  uniqueEmail,
} from './utils.js';

describe('Auth и роли (e2e)', () => {
  let app: INestApplication<App>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('регистрация: роль USER, httpOnly-куки с префиксом shop_, пароль не отдаётся', async () => {
    const res = await http()
      .post('/auth/register')
      .send({ email: uniqueEmail(), name: 'Аня', password: 'secret123' })
      .expect(201);
    expect(res.body).toMatchObject({ role: 'USER' });
    expect(res.body).not.toHaveProperty('password');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.find((c) => c.startsWith('shop_access_token='))).toMatch(
      /HttpOnly/,
    );
    expect(cookies.find((c) => c.startsWith('shop_refresh_token='))).toMatch(
      /Path=\/auth/,
    );
  });

  it('роль нельзя передать при регистрации (forbidNonWhitelisted)', async () => {
    await http()
      .post('/auth/register')
      .send({
        email: uniqueEmail(),
        name: 'Хакер',
        password: 'secret123',
        role: 'ADMIN',
      })
      .expect(400);
  });

  it('админские маршруты: гость → 401, покупатель → 403, администратор → 200', async () => {
    await http().get('/admin/stats').expect(401);
    const { agent: user } = await registerUser(app);
    await user.get('/admin/stats').expect(403);
    await user
      .post('/admin/categories')
      .send({ name: 'X', icon: 'package' })
      .expect(403);
    const { agent: admin } = await registerUser(app, { admin: true });
    const stats = await admin.get('/admin/stats').expect(200);
    expect(stats.body).toHaveProperty('productsCount');
  });

  it('/auth/me возвращает роль; refresh сохраняет роль', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    expect((await admin.get('/auth/me').expect(200)).body.role).toBe('ADMIN');
    const res = await admin.post('/auth/refresh').expect(200);
    expect(getCookie(res, 'shop_access_token')).toBeTruthy();
    await admin.get('/admin/stats').expect(200);
  });

  it('профиль: смена имени; лишние поля (email, role) запрещены', async () => {
    const { agent } = await registerUser(app);
    const res = await agent
      .patch('/auth/me')
      .send({ name: '  Новое имя ' })
      .expect(200);
    expect(res.body).toMatchObject({ name: 'Новое имя', role: 'USER' });
    await agent
      .patch('/auth/me')
      .send({ name: 'X', role: 'ADMIN' })
      .expect(400);
  });

  it('смена пароля: проверка текущего, старый пароль перестаёт работать, другие сессии закрываются', async () => {
    const { agent, email } = await registerUser(app);
    // Вторая сессия того же пользователя (другое устройство)
    const other = request.agent(app.getHttpServer());
    await other
      .post('/auth/login')
      .send({ email, password: 'secret123' })
      .expect(200);

    await agent
      .post('/auth/password')
      .send({ currentPassword: 'wrong', newPassword: 'newsecret123' })
      .expect(400);
    await agent
      .post('/auth/password')
      .send({ currentPassword: 'secret123', newPassword: 'newsecret123' })
      .expect(204);

    await http()
      .post('/auth/login')
      .send({ email, password: 'secret123' })
      .expect(401);
    await http()
      .post('/auth/login')
      .send({ email, password: 'newsecret123' })
      .expect(200);
    await agent.post('/auth/refresh').expect(200); // текущая сессия жива
    await other.post('/auth/refresh').expect(401); // другая закрыта
  });

  it('приглашение сотрудника: пароль задаёт сам сотрудник, ссылка одноразовая', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    const { agent: buyer, email: buyerEmail } = await registerUser(app);
    const email = uniqueEmail('picker');
    const body = { email, name: 'Новый сборщик', role: 'PICKER' };

    await buyer.post('/admin/staff/invites').send(body).expect(403);
    const res = await admin.post('/admin/staff/invites').send(body).expect(201);
    const { token, invite } = res.body as {
      token: string;
      invite: { id: number };
    };
    expect(res.body.invite).toMatchObject({ email, role: 'PICKER' });
    expect(res.body.invite).not.toHaveProperty('tokenHash');
    await admin.post('/admin/staff/invites').send(body).expect(409); // уже приглашён
    // Рабочий аккаунт — на отдельную почту; только сборщик или курьер
    await admin
      .post('/admin/staff/invites')
      .send({ ...body, email: buyerEmail })
      .expect(409);
    await admin
      .post('/admin/staff/invites')
      .send({ ...body, email: uniqueEmail(), role: 'ADMIN' })
      .expect(400);

    // Приглашение висит в списке, пока не принято
    let staff = await admin
      .get('/admin/staff')
      .query({ role: 'PICKER' })
      .expect(200);
    expect(staff.body.invites.map((i: { email: string }) => i.email)).toContain(
      email,
    );

    // Перевыпуск: старая ссылка перестаёт работать
    const renewed = await admin
      .post(`/admin/staff/invites/${invite.id}/renew`)
      .expect(201);
    const newToken = (renewed.body as { token: string }).token;
    await http().get(`/auth/invites/${token}`).expect(404);

    const info = await http().get(`/auth/invites/${newToken}`).expect(200);
    expect(info.body).toMatchObject({
      email,
      name: 'Новый сборщик',
      role: 'PICKER',
    });

    const staffAgent = request.agent(app.getHttpServer());
    await staffAgent
      .post(`/auth/invites/${newToken}/accept`)
      .send({ password: 'short' })
      .expect(400);
    const accepted = await staffAgent
      .post(`/auth/invites/${newToken}/accept`)
      .send({ password: 'secret123' })
      .expect(201);
    expect(accepted.body).toMatchObject({ email, role: 'PICKER' });
    expect(accepted.body).not.toHaveProperty('password');
    await staffAgent.get('/warehouse/tasks').expect(200); // сразу вошёл
    await http()
      .post(`/auth/invites/${newToken}/accept`)
      .send({ password: 'secret123' })
      .expect(404); // ссылка одноразовая

    staff = await admin
      .get('/admin/staff')
      .query({ role: 'PICKER' })
      .expect(200);
    expect(staff.body.members.map((u: { email: string }) => u.email)).toContain(
      email,
    );
    expect(
      staff.body.invites.map((i: { email: string }) => i.email),
    ).not.toContain(email);
    await admin.get('/admin/staff').query({ role: 'USER' }).expect(400);
  });

  it('сброс пароля сотрудника: старый пароль и сессии закрыты, новый задаёт сам сотрудник', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    const {
      agent: courier,
      user,
      email,
    } = await registerUser(app, {
      role: 'COURIER',
    });
    const { user: buyer } = await registerUser(app);

    await courier.post(`/admin/staff/${user.id}/password-reset`).expect(403);
    await admin.post(`/admin/staff/${buyer.id}/password-reset`).expect(400); // только сотрудникам
    await admin.post('/admin/staff/999999/password-reset').expect(404);

    const first = await admin
      .post(`/admin/staff/${user.id}/password-reset`)
      .expect(201);
    // Старый пароль не подходит, refresh-сессии закрыты
    await http()
      .post('/auth/login')
      .send({ email, password: 'secret123' })
      .expect(401);
    await courier.post('/auth/refresh').expect(401);

    // Повторный сброс: прежняя ссылка перестаёт работать
    const second = await admin
      .post(`/admin/staff/${user.id}/password-reset`)
      .expect(201);
    const oldToken = (first.body as { token: string }).token;
    const token = (second.body as { token: string }).token;
    await http().get(`/auth/password-resets/${oldToken}`).expect(404);

    const staff = await admin
      .get('/admin/staff')
      .query({ role: 'COURIER' })
      .expect(200);
    const member = (
      staff.body.members as { id: number; passwordReset: unknown }[]
    ).find((m) => m.id === user.id);
    expect(member?.passwordReset).toBeTruthy();

    const info = await http().get(`/auth/password-resets/${token}`).expect(200);
    expect(info.body).toMatchObject({ email, role: 'COURIER' });

    const agent = request.agent(app.getHttpServer());
    await agent
      .post(`/auth/password-resets/${token}`)
      .send({ password: 'short' })
      .expect(400);
    await agent
      .post(`/auth/password-resets/${token}`)
      .send({ password: 'newsecret123' })
      .expect(201);
    await agent.get('/delivery/tasks').expect(200); // сразу вошёл
    await http()
      .post(`/auth/password-resets/${token}`)
      .send({ password: 'newsecret123' })
      .expect(404); // ссылка одноразовая
    await http()
      .post('/auth/login')
      .send({ email, password: 'newsecret123' })
      .expect(200);
  });

  it('сотрудник не меняет пароль сам — просит новый, администратор видит запрос', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    const { agent: picker, user } = await registerUser(app, { role: 'PICKER' });
    const { agent: buyer } = await registerUser(app);

    await picker
      .post('/auth/password')
      .send({ currentPassword: 'secret123', newPassword: 'newsecret123' })
      .expect(403);
    await buyer.post('/auth/password-reset-request').expect(403); // покупатель меняет пароль сам

    const req = await picker.post('/auth/password-reset-request').expect(201);
    expect(req.body.resetRequestedAt).toBeTruthy();
    const me = await picker.get('/auth/me').expect(200);
    expect(me.body.resetRequestedAt).toBeTruthy(); // в профиле видно «запрос отправлен»

    const list = await admin
      .get('/admin/staff')
      .query({ role: 'PICKER' })
      .expect(200);
    const card = (
      list.body.members as { id: number; resetRequestedAt: string | null }[]
    ).find((m) => m.id === user.id);
    expect(card?.resetRequestedAt).toBeTruthy();
    const profile = await admin.get(`/admin/staff/${user.id}`).expect(200);
    expect(profile.body.resetRequestedAt).toBeTruthy();

    // Администратор сбросил — запрос закрыт
    await admin.post(`/admin/staff/${user.id}/password-reset`).expect(201);
    const after = await admin.get(`/admin/staff/${user.id}`).expect(200);
    expect(after.body.resetRequestedAt).toBeNull();
  });

  it('страница сотрудника: профиль и его цифры — только администратору', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    const { agent: picker, user } = await registerUser(app, { role: 'PICKER' });
    const { user: buyer } = await registerUser(app);

    const res = await admin.get(`/admin/staff/${user.id}`).expect(200);
    expect(res.body).toMatchObject({
      id: user.id,
      role: 'PICKER',
      passwordReset: null,
    });
    expect(res.body.devices).toBeGreaterThanOrEqual(1); // вошёл в registerUser
    expect(res.body.lastLoginAt).toBeTruthy();
    expect(res.body).not.toHaveProperty('password');
    await admin.get(`/admin/staff/${buyer.id}`).expect(404); // покупатель — не сотрудник

    const stats = await admin
      .get(`/warehouse/stats/pickers/${user.id}`)
      .expect(200);
    expect(stats.body).toMatchObject({ total: 0, today: { orders: 0 } });
    await admin.get(`/delivery/stats/couriers/${user.id}`).expect(200);
    // Сам сотрудник чужие цифры не смотрит — только свои через /warehouse/stats
    await picker.get(`/warehouse/stats/pickers/${user.id}`).expect(403);
    await picker.get('/warehouse/stats').expect(200);
  });

  it('отозванное приглашение не работает', async () => {
    const { agent: admin } = await registerUser(app, { admin: true });
    const res = await admin
      .post('/admin/staff/invites')
      .send({ email: uniqueEmail('courier'), name: 'Курьер', role: 'COURIER' })
      .expect(201);
    const { token, invite } = res.body as {
      token: string;
      invite: { id: number };
    };
    await admin.delete(`/admin/staff/invites/${invite.id}`).expect(204);
    await http().get(`/auth/invites/${token}`).expect(404);
    await admin.delete(`/admin/staff/invites/${invite.id}`).expect(404);
  });

  it('сборщик и курьер не покупают: корзина, заказы, избранное, адреса и отзывы закрыты', async () => {
    for (const role of ['PICKER', 'COURIER'] as const) {
      const { agent } = await registerUser(app, { role });
      await agent.get('/cart').expect(403);
      await agent.get('/orders').expect(403);
      await agent.post('/orders').send({}).expect(403);
      await agent.get('/favorites').expect(403);
      await agent.get('/addresses').expect(403);
      await agent.get('/reviews/mine').expect(403);
    }
    // Покупатель — как раньше
    const { agent: buyer } = await registerUser(app);
    await buyer.get('/cart').expect(200);
  });

  it('администратор меняет роль другого пользователя, но не свою; второго админа не назначить', async () => {
    const { agent: admin, user: me } = await registerUser(app, { admin: true });
    const { user: otherAdmin } = await registerUser(app, { admin: true });
    const { user } = await registerUser(app);
    const res = await admin
      .patch(`/admin/users/${user.id}/role`)
      .send({ role: 'COURIER' })
      .expect(200);
    expect(res.body.role).toBe('COURIER');
    await admin
      .patch(`/admin/users/${user.id}/role`)
      .send({ role: 'ADMIN' })
      .expect(400);
    await admin
      .patch(`/admin/users/${otherAdmin.id}/role`)
      .send({ role: 'USER' })
      .expect(400);
    await admin
      .patch(`/admin/users/${me.id}/role`)
      .send({ role: 'USER' })
      .expect(400);
  });
});
