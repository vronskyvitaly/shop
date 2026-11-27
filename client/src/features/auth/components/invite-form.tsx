'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { LinkIcon, Truck, Warehouse } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { PasswordField } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { Skeleton } from '@/components/ui/skeleton';
import { getErrorMessage } from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';
import { STAFF_HOME } from '@/lib/staff';
import { acceptInviteSchema, type AcceptInviteValues } from '@/lib/validation/auth.schemas';
import { useAcceptInviteMutation, useGetInviteQuery, useGetMeQuery } from '../api';
import { AuthCard } from './auth-card';
import { PasswordChecks } from './password-checks';

const ROLE_TEXT = {
  PICKER: { title: 'сборщиком', place: 'склад', icon: <Warehouse /> },
  COURIER: { title: 'курьером', place: 'доставку', icon: <Truck /> },
} as const;

// Сотрудник открыл ссылку-приглашение: придумывает пароль и сразу попадает на свою доску.
// Администратор пароля не знает
export function InviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [accept, acceptState] = useAcceptInviteMutation();
  const [leaving, setLeaving] = useState(false);
  // Вход сбрасывает весь кеш RTK Query (и состояние мутации тоже), и приглашение перезапросилось бы —
  // а оно уже удалено (404). С отправки до перехода на доску не спрашиваем его, показываем скелетон
  const { data: invite, isError, error } = useGetInviteQuery(token, { skip: leaving });
  const { data: me } = useGetMeQuery();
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
  if (!invite) return <Skeleton className="h-96 rounded-3xl" />;

  const text = ROLE_TEXT[invite.role];
  const onSubmit = async ({ password }: AcceptInviteValues) => {
    setLeaving(true);
    const result = await accept({ token, password });
    if (result.error) setLeaving(false);
    else router.replace(STAFF_HOME[invite.role]);
  };

  return (
    <AuthCard>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <span className="flex size-12 items-center justify-center rounded-2xl bg-blue-600 text-white [&>svg]:size-6">
          {text.icon}
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            {invite.name}, вас пригласили {text.title}
          </h1>
          <p className="text-sm text-zinc-500">
            Придумайте пароль — и сразу попадёте на {text.place}. Ссылка действует до {formatDateTime(invite.expiresAt)}
          </p>
        </div>
        <div className="flex flex-col gap-0.5 rounded-xl bg-zinc-50 px-3.5 py-2.5 text-sm">
          <span className="text-xs text-zinc-500">Почта для входа</span>
          <span className="truncate font-medium">{invite.email}</span>
        </div>
        {/* Для менеджера паролей: сохранит пароль вместе с этой почтой */}
        <input type="email" name="username" autoComplete="username" value={invite.email} readOnly hidden />

        {me && (
          <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Сейчас вы вошли как {me.email}. После принятия приглашения войдёте рабочим аккаунтом — для покупок заходите
            с личного
          </p>
        )}
        <FormError message={acceptState.isError ? getErrorMessage(acceptState.error) : undefined} />
        <PasswordField
          label="Пароль"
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
        <Button type="submit" size="lg" loading={acceptState.isLoading}>
          Принять приглашение
        </Button>
      </form>
    </AuthCard>
  );
}
