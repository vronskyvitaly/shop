import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { StaffProfile } from '@/features/staff/components/staff-profile';

export const metadata: Metadata = { title: 'Сотрудник' };

// Админка ничего не показывает, пока в браузере не подтверждена роль ADMIN (AdminShell), поэтому
// страница с [id] не попадает в статичную оболочку. Отключаем для неё dev-проверку «мгновенной навигации»
export const instant = false;

// Страница сборщика или курьера (только администратор — проверяет AdminShell). params — внутри Suspense
export default function StaffPage({ params }: PageProps<'/admin/staff/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-44 rounded-2xl" />}>
      <StaffRoute params={params} />
    </Suspense>
  );
}

async function StaffRoute({ params }: Pick<PageProps<'/admin/staff/[id]'>, 'params'>) {
  const { id } = await params;
  return <StaffProfile id={Number(id)} />;
}
