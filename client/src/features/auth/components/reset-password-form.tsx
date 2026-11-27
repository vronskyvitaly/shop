'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, LinkIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';
import { isStaff, STAFF_HOME } from '@/lib/staff';
import { acceptInviteSchema, type AcceptInviteValues } from '@/lib/validation/auth.schemas';
import { useGetPasswordResetQuery, useResetPasswordMutation } from '../api';
import { AuthCard } from './auth-card';
import { PasswordChecks } from './password-checks';

// Администратор сбросил пароль сотруднику: по ссылке сотрудник задаёт новый и сразу попадает на свою доску.
// Администратор нового пароля не знает
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [resetPassword, resetState] = useResetPasswordMutation();
  const [leaving, setLeaving] = useState(false);
  // Вход сбрасывает весь кеш RTK Query (и состояние мутации тоже), и ссылка перезапросилась бы —
  // а она уже использована (404). С отправки до перехода на доску не спрашиваем её
  const { data: reset, isError, error } = useGetPasswordResetQuery(token, { skip: leaving });
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });
  const [password, confirmPassword] = useWatch({ control, name: ['password', 'confirmPassword'] });

  if (isError)
    return (
      <AuthCard>
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <LinkIcon className="size-6" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">Ссылка не работает</h1>
          <p className="text-sm text-zinc-500">{getErrorMessage(error)}</p>
        </div>
      </AuthCard>
    );
  if (!reset) return <Skeleton className="h-96 rounded-3xl" />;

  const onSubmit = async ({ password }: AcceptInviteValues) => {
    setLeaving(true);
    const result = await resetPassword({ token, password });
    if (result.error) setLeaving(false);
    else router.replace(isStaff(reset.role) ? STAFF_HOME[reset.role] : '/');
  };

  return (
    <AuthCard>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <span className="flex size-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
          <KeyRound className="size-6" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            {reset.name ? `${reset.name}, придумайте новый пароль` : 'Придумайте новый пароль'}
          </h1>
          <p className="text-sm text-zinc-500">
            Администратор сбросил пароль от рабочего аккаунта. Старый больше не подходит. Ссылка действует до{' '}
            {formatDateTime(reset.expiresAt)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-sm">
          <span className="text-xs text-zinc-500">Почта для входа</span>
          <span className="truncate font-medium">{reset.email}</span>
        </div>
        {/* Для менеджера паролей: обновит сохранённый пароль у этой почты */}
        <input type="email" name="username" autoComplete="username" value={reset.email} readOnly hidden />
        <FormError message={resetState.isError ? getErrorMessage(resetState.error) : undefined} />
        <PasswordField
          label="Новый пароль"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Повторите пароль"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <PasswordChecks password={password} confirm={confirmPassword} />
        <Button type="submit" size="lg" loading={resetState.isLoading}>
          Сохранить и войти
        </Button>
      </form>
    </AuthCard>
  );
}
