import { Home, PackageSearch, Search } from 'lucide-react';
import Link from 'next/link';
import { BackButton } from './back-button';

// Экран «не найдено»: неизвестный адрес (app/not-found.tsx) и удалённый или скрытый товар.
// Поиск — обычная форма GET на главную (?search=…): работает и без JavaScript
export function NotFoundView({
  title = 'Такой страницы нет',
  text = 'Возможно, ссылка устарела или в адресе опечатка. Найдите нужное через поиск или вернитесь на главную.',
}: {
  title?: string;
  text?: string;
}) {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 py-10 text-center sm:py-16">
      <div className="relative">
        <span
          aria-hidden
          className="block bg-gradient-to-br from-blue-600 to-violet-500 bg-clip-text text-[7rem] leading-none font-black tracking-tighter text-transparent sm:text-[9rem]"
        >
          404
        </span>
        <span className="absolute -right-3 -bottom-2 flex size-14 rotate-12 items-center justify-center rounded-2xl bg-white text-blue-600 shadow-lg">
          <PackageSearch className="size-7" />
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="text-zinc-500">{text}</p>
      </div>

      <form
        action="/"
        method="get"
        role="search"
        className="flex w-full max-w-md overflow-hidden rounded-xl border-2 border-blue-600 bg-white"
      >
        <input
          name="search"
          type="search"
          required
          placeholder="Например, наушники"
          aria-label="Поиск товаров"
          className="h-11 min-w-0 flex-1 px-3 text-base outline-none sm:text-sm"
        />
        <button
          type="submit"
          aria-label="Найти"
          className="flex w-12 items-center justify-center bg-blue-600 text-white hover:bg-blue-700"
        >
          <Search className="size-5" />
        </button>
      </form>

      <div className="flex flex-wrap justify-center gap-2">
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Home className="size-4" />
          На главную
        </Link>
        <BackButton />
      </div>
    </section>
  );
}
