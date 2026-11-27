import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { InviteForm } from '@/features/auth/components/invite-form';

export const metadata: Metadata = { title: 'Приглашение', robots: { index: false } };

// Ссылка-приглашение сборщика или курьера. params читаем внутри Suspense (cacheComponents)
export default function InvitePage({ params }: PageProps<'/invite/[token]'>) {
  return (
    <div className="flex flex-1 items-start justify-center py-10">
      <div className="w-full max-w-sm">
        <Suspense fallback={<Skeleton className="h-96 rounded-3xl" />}>
          <InviteRoute params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function InviteRoute({ params }: Pick<PageProps<'/invite/[token]'>, 'params'>) {
  const { token } = await params;
  return <InviteForm token={token} />;
}
