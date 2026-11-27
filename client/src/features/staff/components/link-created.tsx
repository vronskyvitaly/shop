'use client';

import { Check, Copy, Link2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { Button } from '@/components/ui/button';
import { showToast } from '@/lib/toast';

// Одноразовая ссылка для сотрудника (приглашение или новый пароль): видна только сейчас — в базе лишь её хеш
export function LinkCreated({
  title,
  link,
  hint,
  onClose,
  children,
}: {
  title: string;
  link: string;
  hint: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      showToast({ title: 'Не получилось скопировать', description: 'Выделите ссылку и скопируйте вручную' });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <span className="flex size-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <Link2 className="size-6" />
      </span>
      <div className="flex flex-col gap-1 pr-8">
        <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
        <p className="text-sm text-zinc-500">{children}</p>
      </div>
      <p className="rounded-2xl bg-zinc-50 p-4 font-mono text-xs break-all text-zinc-700 select-all">{link}</p>
      <p className="-mt-2 text-xs text-zinc-500">{hint}</p>
      <div className="flex gap-2">
        <Button variant="outline" size="lg" className="flex-1" onClick={copy}>
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          {copied ? 'Скопировано' : 'Скопировать'}
        </Button>
        <Button size="lg" className="flex-1" onClick={onClose}>
          Готово
        </Button>
      </div>
    </div>
  );
}
