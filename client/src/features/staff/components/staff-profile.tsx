'use client';

import {
  ArrowLeft,
  Banknote,
  CalendarDays,
  KeyRound,
  LogIn,
  Mail,
  MonitorSmartphone,
  PackageCheck,
  Timer,
  Trophy,
  Truck,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { Badge, Card } from '@/components/ui/card';
import { FormError } from '@/components/ui/form-error';
import { Skeleton } from '@/components/ui/skeleton';
import { type PasswordResetResult, type StaffProfile as Profile, useGetStaffMemberQuery } from '@/features/admin/api';
import { useGetCourierStatsQuery } from '@/features/delivery/api';
import { useGetPickerStatsQuery } from '@/features/warehouse/api';
import { getErrorMessage } from '@/lib/api/errors';
import { formatDate, formatDateTime, formatMinutes, formatPrice, itemsLabel, ordersLabel } from '@/lib/format';
import { STAFF_HOME } from '@/lib/staff';
import { ResetLinkModal, ResetPasswordButton } from './reset-password-button';
import { RecentList, StatsRow, StatTile, StatTiles, StatTilesSkeleton, WeekChart } from './staff-panel';

const ROLE_TEXT = {
  PICKER: { label: 'Сборщик', back: 'Склад', icon: <Warehouse /> },
  COURIER: { label: 'Курьер', back: 'Доставка', icon: <Truck /> },
} as const;

// Страница сотрудника в админке: кто он, когда заходил, сколько сделал, и сброс пароля.
// Открывается кликом по карточке в блоке «Сборщики» / «Курьеры»
export function StaffProfile({ id }: { id: number }) {
  const { data: member, isError, error } = useGetStaffMemberQuery(id);
  // Ссылка после сброса — здесь, а не в кнопке: баннер с кнопкой исчезает, как только запрос закрыт
  const [resetResult, setResetResult] = useState<PasswordResetResult | null>(null);

  if (isError) return <FormError message={getErrorMessage(error)} />;
  if (!member)
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-44 rounded-2xl" />
        <StatTilesSkeleton />
      </div>
    );

  const text = ROLE_TEXT[member.role];
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={STAFF_HOME[member.role]}
        className="flex w-fit items-center gap-1.5 text-sm text-blue-600 hover:underline"
      >
        <ArrowLeft className="size-4" />
        {text.back}
      </Link>

      {member.resetRequestedAt && <ResetRequestBanner member={member} onReset={setResetResult} />}

      <ProfileCard member={member} onReset={setResetResult} />

      {member.role === 'PICKER' ? <PickerStats id={member.id} /> : <CourierStats id={member.id} />}

      {resetResult && (
        <ResetLinkModal name={member.name ?? member.email} result={resetResult} onClose={() => setResetResult(null)} />
      )}
    </div>
  );
}

// Сотрудник сам попросил новый пароль: сброс тут же, в баннере. После сброса запрос закроется
function ResetRequestBanner({ member, onReset }: { member: Profile; onReset: (result: PasswordResetResult) => void }) {
  const name = member.name ?? member.email;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 sm:flex-row sm:items-center">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-rose-600">
        <KeyRound className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-rose-900">{name} просит новый пароль</p>
        <p className="text-sm text-rose-800">
          Запрос от {formatDateTime(member.resetRequestedAt!)}. Сбросьте пароль и отправьте сотруднику ссылку — новый
          пароль он задаст сам
        </p>
      </div>
      <ResetPasswordButton
        id={member.id}
        role={member.role}
        name={name}
        pending={Boolean(member.passwordReset)}
        onReset={onReset}
      />
    </div>
  );
}

function ProfileCard({ member, onReset }: { member: Profile; onReset: (result: PasswordResetResult) => void }) {
  const text = ROLE_TEXT[member.role];
  const name = member.name ?? member.email;
  const resetUntil = member.passwordReset?.expiresAt;
  const resetExpired = resetUntil !== undefined && new Date(resetUntil) < new Date();

  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <span className="flex size-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-violet-600 text-3xl font-bold text-white">
        {name.charAt(0).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold">{name}</h1>
          <Badge className="bg-blue-50 text-blue-700">
            <span className="mr-1 inline-flex [&>svg]:size-3.5">{text.icon}</span>
            {text.label}
          </Badge>
          {resetUntil && (
            <Badge className={resetExpired ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}>
              {resetExpired ? 'Ссылка на пароль устарела' : 'Ждёт новый пароль'}
            </Badge>
          )}
        </div>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <Info icon={<Mail />} label="Почта для входа">
            <a href={`mailto:${member.email}`} className="text-blue-600 hover:underline">
              {member.email}
            </a>
          </Info>
          <Info icon={<CalendarDays />} label="В команде">
            с {formatDate(member.createdAt)}
          </Info>
          <Info icon={<LogIn />} label="Последний вход">
            {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : 'сейчас не в системе'}
          </Info>
          <Info icon={<MonitorSmartphone />} label="Вошёл на устройствах">
            {member.devices}
          </Info>
          {resetUntil && (
            <Info icon={<KeyRound />} label="Ссылка на новый пароль">
              {resetExpired ? 'устарела — сбросьте ещё раз' : `действует до ${formatDateTime(resetUntil)}`}
            </Info>
          )}
        </dl>
      </div>
      {/* Есть запрос от сотрудника — кнопка сброса уже в баннере над карточкой */}
      {!member.resetRequestedAt && (
        <div className="flex shrink-0 flex-col gap-2">
          <ResetPasswordButton
            id={member.id}
            role={member.role}
            name={name}
            pending={Boolean(resetUntil)}
            onReset={onReset}
          />
          <p className="max-w-56 text-xs text-zinc-500">
            Забыл пароль — сбросьте: старый перестанет работать, а новый сотрудник придумает сам по ссылке
          </p>
        </div>
      )}
    </Card>
  );
}

function Info({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-zinc-400 [&>svg]:size-4">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs text-zinc-500">{label}</dt>
        <dd className="truncate font-medium">{children}</dd>
      </div>
    </div>
  );
}

function PickerStats({ id }: { id: number }) {
  const { data: stats } = useGetPickerStatsQuery(id);
  if (!stats) return <StatTilesSkeleton />;

  return (
    <>
      <StatTiles>
        <StatTile
          tone="green"
          icon={<PackageCheck />}
          label="Собрано сегодня"
          value={stats.today.orders}
          hint={itemsLabel(stats.today.units)}
        />
        <StatTile
          tone="amber"
          icon={<Warehouse />}
          label="Собирает сейчас"
          value={stats.inProgress}
          hint={stats.inProgress ? 'заказ в работе' : 'свободен'}
        />
        <StatTile
          tone="violet"
          icon={<Timer />}
          label="Среднее время сборки"
          value={stats.week.avgMinutes === null ? '—' : formatMinutes(stats.week.avgMinutes)}
          hint="за 7 дней"
        />
        <StatTile
          tone="blue"
          icon={<Trophy />}
          label="Собрано всего"
          value={stats.total}
          hint={`за 7 дней: ${stats.week.orders}`}
        />
      </StatTiles>
      <StatsRow>
        <WeekChart
          title="Собрано за неделю"
          days={stats.days}
          summary={`${ordersLabel(stats.week.orders)} · ${itemsLabel(stats.week.units)}`}
        />
        <RecentList
          title="Последние сборки"
          empty="За неделю сборок не было"
          items={stats.recent.map((task) => ({
            key: task.orderId,
            title: `Заказ №${task.orderId}`,
            subtitle: `${itemsLabel(task.units)} · ${formatDateTime(task.doneAt)}`,
            aside: task.minutes === null ? undefined : formatMinutes(task.minutes),
          }))}
        />
      </StatsRow>
    </>
  );
}

function CourierStats({ id }: { id: number }) {
  const { data: stats } = useGetCourierStatsQuery(id);
  if (!stats) return <StatTilesSkeleton />;

  return (
    <>
      <StatTiles>
        <StatTile
          tone="green"
          icon={<PackageCheck />}
          label="Доставлено сегодня"
          value={stats.today.orders}
          hint={`за 7 дней: ${stats.week.orders}`}
        />
        <StatTile
          tone="amber"
          icon={<Truck />}
          label="Везёт сейчас"
          value={stats.inTransit}
          hint={stats.inTransit ? 'заказы в пути' : 'свободен'}
        />
        <StatTile
          tone="violet"
          icon={<Banknote />}
          label="Наличные сегодня"
          value={formatPrice(stats.today.cash)}
          hint={`за 7 дней: ${formatPrice(stats.week.cash)}`}
        />
        <StatTile
          tone="blue"
          icon={<Timer />}
          label="Среднее время в пути"
          value={stats.week.avgMinutes === null ? '—' : formatMinutes(stats.week.avgMinutes)}
          hint={`доставлено всего: ${stats.total}`}
        />
      </StatTiles>
      <StatsRow>
        <WeekChart
          title="Доставлено за неделю"
          days={stats.days}
          summary={`${ordersLabel(stats.week.orders)} · ${formatPrice(stats.week.cash)} наличными`}
        />
        <RecentList
          title="Последние доставки"
          empty="За неделю доставок не было"
          items={stats.recent.map((task) => ({
            key: task.orderId,
            title: `Заказ №${task.orderId}`,
            subtitle: `${task.address} · ${formatDateTime(task.deliveredAt)}`,
            aside: task.minutes === null ? undefined : formatMinutes(task.minutes),
          }))}
        />
      </StatsRow>
    </>
  );
}
