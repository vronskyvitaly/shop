import { baseApi } from '@/lib/api/base-api';
import type { Role, User } from '@/lib/api/types';
import { reconnectSocket } from '@/lib/socket/shop-socket';
import type { StaffRole } from '@/lib/staff';
import type { LoginValues, RegisterValues } from '@/lib/validation/auth.schemas';

// Токены приходят в httpOnly-куках (Set-Cookie), в теле — только пользователь
export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Текущий пользователь. Ошибка = гость (baseQuery уже пытался сделать refresh)
    getMe: build.query<User, void>({
      query: () => '/auth/me',
      providesTags: ['Me'],
    }),

    login: build.mutation<User, LoginValues>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
      onQueryStarted: (_values, { dispatch, queryFulfilled }) => signedIn(dispatch, queryFulfilled),
    }),

    register: build.mutation<User, RegisterValues>({
      // confirmPassword только для формы: сервер отклонит лишние поля (forbidNonWhitelisted)
      query: ({ email, name, password }) => ({
        url: '/auth/register',
        method: 'POST',
        body: { email, name, password },
      }),
      onQueryStarted: (_values, { dispatch, queryFulfilled }) => signedIn(dispatch, queryFulfilled),
    }),

    // Приглашение сотрудника: кого и на какую роль пригласили (страница /invite/<token>)
    getInvite: build.query<{ email: string; name: string; role: StaffRole; expiresAt: string }, string>({
      query: (token) => `/auth/invites/${encodeURIComponent(token)}`,
    }),

    // Сотрудник сам задаёт пароль — и сразу входит, как после регистрации
    acceptInvite: build.mutation<User, { token: string; password: string }>({
      query: ({ token, password }) => ({
        url: `/auth/invites/${encodeURIComponent(token)}/accept`,
        method: 'POST',
        body: { password },
      }),
      onQueryStarted: (_values, { dispatch, queryFulfilled }) => signedIn(dispatch, queryFulfilled),
    }),

    // Сброс пароля сотрудника: чей аккаунт (страница /reset/<token>)
    getPasswordReset: build.query<{ email: string; name: string | null; role: Role; expiresAt: string }, string>({
      query: (token) => `/auth/password-resets/${encodeURIComponent(token)}`,
    }),

    // Сотрудник задаёт новый пароль — и сразу входит
    resetPassword: build.mutation<User, { token: string; password: string }>({
      query: ({ token, password }) => ({
        url: `/auth/password-resets/${encodeURIComponent(token)}`,
        method: 'POST',
        body: { password },
      }),
      onQueryStarted: (_values, { dispatch, queryFulfilled }) => signedIn(dispatch, queryFulfilled),
    }),

    // Ответ — обновлённый пользователь: кладём его в getMe, имя в шапке поменяется сразу
    updateProfile: build.mutation<User, { name: string }>({
      query: (body) => ({ url: '/auth/me', method: 'PATCH', body }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(authApi.util.upsertQueryData('getMe', undefined, data));
        } catch {
          // ошибку покажет форма
        }
      },
    }),

    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/password', method: 'POST', body }),
    }),

    // Сотрудник просит новый пароль у администратора. Время запроса сразу кладём в getMe —
    // профиль покажет «запрос отправлен» без лишнего /auth/me
    requestPasswordReset: build.mutation<{ resetRequestedAt: string }, void>({
      query: () => ({ url: '/auth/password-reset-request', method: 'POST' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(
            authApi.util.updateQueryData('getMe', undefined, (me) => {
              me.resetRequestedAt = data.resetRequestedAt;
            }),
          );
        } catch {
          // ошибку покажет карточка
        }
      },
    }),

    logout: build.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } finally {
          // Корзина, избранное и заказы прошлого пользователя не должны остаться в кеше
          dispatch(baseApi.util.resetApiState());
          reconnectSocket(); // дальше — гостем
        }
      },
    }),
  }),
});

// Вход/регистрация: сбрасываем кеш гостя, кладём пользователя в getMe без лишнего запроса /auth/me
// и переподключаем сокет уже с куками — чтобы получать события о своих заказах
async function signedIn(dispatch: (action: unknown) => unknown, queryFulfilled: Promise<{ data: User }>) {
  try {
    const { data } = await queryFulfilled;
    dispatch(baseApi.util.resetApiState());
    dispatch(authApi.util.upsertQueryData('getMe', undefined, data));
    reconnectSocket();
  } catch {
    // ошибку покажет форма через isError/error мутации
  }
}

export const {
  useGetMeQuery,
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useRequestPasswordResetMutation,
  useGetInviteQuery,
  useAcceptInviteMutation,
  useGetPasswordResetQuery,
  useResetPasswordMutation,
} = authApi;
