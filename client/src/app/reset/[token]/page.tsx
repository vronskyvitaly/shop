import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';

export const metadata: Metadata = { title: 'Новый пароль', robots: { index: false } };

// Ссылка на смену пароля от администратора. params читаем внутри Suspense (cacheComponents)
export default function ResetPasswordPage({ params }: PageProps<'/reset/[token]'>) {
  return (
    <div className="flex flex-1 items-start justify-center py-10">
      <div className="w-full max-w-sm">
        <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
          <ResetRoute params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function ResetRoute({ params }: Pick<PageProps<'/reset/[token]'>, 'params'>) {
  const { token } = await params;
  return <ResetPasswordForm token={token} />;
}
