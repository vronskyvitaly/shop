'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronRight, Clock, KeyRound, MailPlus, RefreshCw, Trash2, Users } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { FormError } from '@/components/ui/form-error';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import {
  type StaffInvite,
  type StaffInviteResult,
  type StaffMember,
  useGetStaffQuery,
  useInviteStaffMutation,
  useRenewStaffInviteMutation,
  useRevokeStaffInviteMutation,
} from '@/features/admin/api';
import { getErrorMessage } from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';
import type { StaffRole } from '@/lib/staff';
import { showToast } from '@/lib/toast';
import { staffInviteSchema, type StaffInviteValues } from '@/lib/validation/auth.schemas';
import { LinkCreated } from './link-created';

const TEXTS: Record<StaffRole, { title: string; one: string; empty: string; place: string }> = {
  PICKER: { title: 'Сборщики', one: 'сборщика', empty: 'Сборщиков пока нет', place: '«Склад»' },
  COURIER: { title: 'Курьеры', one: 'курьера', empty: 'Курьеров пока нет', place: '«Доставка»' },
};

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('');

// Сотрудники склада или доставки — только для администратора. Новых приглашаем ссылкой:
// пароль сотрудник придумывает сам, администратор его не знает
export function StaffMembers({ role }: { role: StaffRole }) {
  const texts = TEXTS[role];
  const { data, isError, error } = useGetStaffQuery(role);
  const [inviting, setInviting] = useState(false);
  // Ссылка после «Новая ссылка» у ожидающего приглашения
  const [renewed, setRenewed] = useState<StaffInviteResult | null>(null);
  // Сколько сотрудников ждут, что им сбросят пароль
  const requests = data?.members.filter((member) => member.resetRequestedAt).length ?? 0;

  return (
    <Card id={`staff-${role.toLowerCase()}`} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex flex-1 items-center gap-2 text-lg font-semibold">
          {texts.title}
          {data && (
            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600">
              {data.members.length}
            </span>
          )}
          {requests > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-700">
              <KeyRound className="size-3" />
              {requests === 1 ? 'Запрос нового пароля' : `Запросов нового пароля: ${requests}`}
            </span>
          )}
        </h2>
        <Button size="sm" onClick={() => setInviting(true)}>
          <MailPlus className="size-4" />
          Пригласить {texts.one}
        </Button>
      </div>

      {isError ? (
        <FormError message={getErrorMessage(error)} />
      ) : !data ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {data.members.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-zinc-500">
              <Users className="size-4 shrink-0" />
              {texts.empty}. Пригласите первого — он придумает пароль и сразу попадёт на страницу {texts.place}
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.members.map((member) => (
                <MemberCard key={member.id} member={member} />
              ))}
            </ul>
          )}

          {data.invites.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-medium text-zinc-500">Ждут принятия приглашения</h3>
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.invites.map((invite) => (
                  <InviteCard key={invite.id} invite={invite} onRenewed={setRenewed} />
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {inviting && <InviteModal role={role} onClose={() => setInviting(false)} />}
      {renewed && (
        <Modal label="Новая ссылка-приглашение" onClose={() => setRenewed(null)}>
          <div className="rounded-3xl bg-white p-8">
            <InviteCreated role={role} result={renewed} onClose={() => setRenewed(null)} renewed />
          </div>
        </Modal>
      )}
    </Card>
  );
}

// Карточка сотрудника — ссылка на его страницу (статистика, сброс пароля)
function MemberCard({ member }: { member: StaffMember }) {
  const name = member.name ?? member.email;
  const resetUntil = member.passwordReset?.expiresAt;

  return (
    <li>
      <Link
        href={`/admin/staff/${member.id}`}
        className="group flex items-center gap-3 rounded-2xl border border-zinc-100 bg-zinc-50 p-3 transition hover:border-blue-200 hover:bg-blue-50/50"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
          {initials(name)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{member.name ?? 'Без имени'}</span>
          <span className="block truncate text-xs text-zinc-500">{member.email}</span>
          {member.resetRequestedAt ? (
            // Сотрудник сам попросил новый пароль — нужно открыть его страницу и сбросить
            <span className="flex items-center gap-1 text-xs font-medium text-rose-600">
              <KeyRound className="size-3" />
              Просит новый пароль
            </span>
          ) : resetUntil ? (
            // Пароль сброшен, новый ещё не задан — войти сотрудник сейчас не может
            <span className="flex items-center gap-1 text-xs text-amber-600">
              <KeyRound className="size-3" />
              Ждёт новый пароль
            </span>
          ) : (
            <span className="block text-xs text-zinc-400">с {formatDateTime(member.createdAt)}</span>
          )}
        </span>
        <ChevronRight className="size-4 shrink-0 text-zinc-300 transition group-hover:text-blue-500" />
      </Link>
    </li>
  );
}

function InviteCard({ invite, onRenewed }: { invite: StaffInvite; onRenewed: (result: StaffInviteResult) => void }) {
  const [renew, renewState] = useRenewStaffInviteMutation();
  const [revoke, revokeState] = useRevokeStaffInviteMutation();
  const expired = new Date(invite.expiresAt) < new Date();

  const onRenew = async () => {
    const result = await renew({ id: invite.id, role: invite.role });
    if (result.data) onRenewed(result.data);
    else showToast({ title: 'Не получилось', description: getErrorMessage(result.error) });
  };

  const onRevoke = async () => {
    if (!confirm(`Отозвать приглашение для ${invite.email}? Ссылка перестанет работать`)) return;
    const result = await revoke({ id: invite.id, role: invite.role });
    if (result.error) showToast({ title: 'Не получилось', description: getErrorMessage(result.error) });
  };

  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-dashed border-zinc-200 p-3">
      <span className="flex items-center gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-sm font-semibold text-zinc-500">
          {initials(invite.name)}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{invite.name}</span>
          <span className="block truncate text-xs text-zinc-500">{invite.email}</span>
          <span className={`flex items-center gap-1 text-xs ${expired ? 'text-rose-600' : 'text-zinc-400'}`}>
            <Clock className="size-3" />
            {expired ? 'Ссылка устарела' : `Ссылка до ${formatDateTime(invite.expiresAt)}`}
          </span>
        </span>
      </span>
      <span className="flex gap-2">
        <Button size="sm" variant="secondary" className="flex-1" loading={renewState.isLoading} onClick={onRenew}>
          <RefreshCw className="size-3.5" />
          Новая ссылка
        </Button>
        <Button size="sm" variant="ghost" loading={revokeState.isLoading} onClick={onRevoke} aria-label="Отозвать">
          <Trash2 className="size-3.5" />
        </Button>
      </span>
    </li>
  );
}

function InviteModal({ role, onClose }: { role: StaffRole; onClose: () => void }) {
  const texts = TEXTS[role];
  const [inviteStaff, { isLoading, isError, error }] = useInviteStaffMutation();
  const [result, setResult] = useState<StaffInviteResult | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<StaffInviteValues>({
    resolver: zodResolver(staffInviteSchema),
    defaultValues: { name: '', email: '' },
  });

  const onSubmit = async (values: StaffInviteValues) => {
    const response = await inviteStaff({ ...values, role });
    if (response.data) setResult(response.data);
  };

  return (
    <Modal label={`Пригласить ${texts.one}`} onClose={onClose}>
      <div className="rounded-3xl bg-white p-8">
        {result ? (
          <InviteCreated role={role} result={result} onClose={onClose} />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
            <div className="flex flex-col gap-1 pr-8">
              <h2 className="text-2xl font-bold tracking-tight">Пригласить {texts.one}</h2>
              <p className="text-sm text-zinc-500">
                Вы получите ссылку для сотрудника. Пароль он придумает сам — вы его не увидите
              </p>
            </div>
            <FormError message={isError ? getErrorMessage(error) : undefined} />
            <Field
              label="Имя"
              autoComplete="off"
              placeholder="Имя и фамилия"
              error={errors.name?.message}
              {...register('name')}
            />
            <Field
              label="Рабочая почта для входа"
              type="email"
              autoComplete="off"
              placeholder="name@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <p className="-mt-2 text-xs text-zinc-500">
              Нужна почта, на которую ещё нет аккаунта: рабочий аккаунт — отдельный, покупки сотрудник делает с личного
            </p>
            <Button type="submit" size="lg" loading={isLoading}>
              Получить ссылку
            </Button>
          </form>
        )}
      </div>
    </Modal>
  );
}

// Ссылка-приглашение: видна только сейчас — в базе хранится лишь её хеш
function InviteCreated({
  role,
  result,
  onClose,
  renewed = false,
}: {
  role: StaffRole;
  result: StaffInviteResult;
  onClose: () => void;
  renewed?: boolean;
}) {
  return (
    <LinkCreated
      title={renewed ? 'Новая ссылка готова' : 'Приглашение готово'}
      link={`${window.location.origin}/invite/${result.token}`}
      hint="Ссылка показывается один раз. Потеряли — нажмите «Новая ссылка» у приглашения"
      onClose={onClose}
    >
      Отправьте ссылку {result.invite.name} любым удобным способом. По ней сотрудник придумает пароль и сразу попадёт на
      страницу {TEXTS[role].place}. Ссылка одноразовая, действует до {formatDateTime(result.invite.expiresAt)}
      {renewed && ' — старая больше не работает'}
    </LinkCreated>
  );
}
