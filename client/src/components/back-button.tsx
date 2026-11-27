'use client';

import { ArrowLeft } from 'lucide-react';
import { useRouter } from 'next/navigation';

// «Назад» по истории браузера. Пришли по прямой ссылке (истории нет) — на главную
export function BackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}
      className="inline-flex h-11 items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 text-sm font-medium text-zinc-800 transition hover:bg-zinc-50"
    >
      <ArrowLeft className="size-4" />
      Назад
    </button>
  );
}
