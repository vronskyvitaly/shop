'use client';

import { KeyRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { type PasswordResetResult, useResetStaffPasswordMutation } from '@/features/admin/api';
import { getErrorMessage } from '@/lib/api/errors';
import { formatDateTime } from '@/lib/format';
import type { StaffRole } from '@/lib/staff';
import { showToast } from '@/lib/toast';
import { LinkCreated } from './link-created';

// Сброс пароля сотрудника: старый сразу перестаёт работать, сотрудника выкидывает со всех устройств,
// администратор получает одноразовую ссылку — новый пароль сотрудник придумывает сам.
// Ссылку показывает ResetLinkModal у родителя: кнопка может исчезнуть сразу после сброса
// (баннер «просит новый пароль» закрывается), а ссылка должна остаться на экране
export function ResetPasswordButton({
  id,
  role,
  name,
  pending,
  onReset,
}: {
  id: number;
  role: StaffRole;
  name: string;
  pending: boolean; // ссылка уже выдана, но новый пароль ещё не задан
  onReset: (result: PasswordResetResult) => void;
}) {
  const [resetPassword, { isLoading }] = useResetStaffPasswordMutation();

  const onClick = async () => {
    if (
      !confirm(
        `Сбросить пароль ${name}? Старый пароль сразу перестанет работать, сотрудника выкинет со всех устройств. ` +
          'Вы получите ссылку — по ней он задаст новый пароль сам',
      )
    )
      return;
    const response = await resetPassword({ id, role });
    if (response.data) onReset(response.data);
    else showToast({ title: 'Не получилось', description: getErrorMessage(response.error) });
  };

  return (
    <Button variant="outline" loading={isLoading} onClick={onClick}>
      <KeyRound className="size-4" />
      {pending ? 'Новая ссылка на пароль' : 'Сбросить пароль'}
    </Button>
  );
}

export function ResetLinkModal({
  name,
  result,
  onClose,
}: {
  name: string;
  result: PasswordResetResult;
  onClose: () => void;
}) {
  return (
    <Modal label="Ссылка на новый пароль" onClose={onClose}>
      <div className="rounded-3xl bg-white p-8">
        <LinkCreated
          title="Пароль сброшен"
          link={`${window.location.origin}/reset/${result.token}`}
          hint="Ссылка показывается один раз. Потеряли — сбросьте пароль ещё раз"
          onClose={onClose}
        >
          Старый пароль больше не работает, {name} вышел со всех устройств. Отправьте ему ссылку: по ней он придумает
          новый пароль — вы его не увидите. Ссылка одноразовая, действует до {formatDateTime(result.expiresAt)}
        </LinkCreated>
      </div>
    </Modal>
  );
}
