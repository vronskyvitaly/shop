import type { Metadata } from 'next';
import { NotFoundView } from '@/components/not-found-view';

export const metadata: Metadata = { title: 'Страница не найдена' };

// 404 для всего магазина: неизвестный адрес или notFound() в любом сегменте. Рисуется внутри
// корневого layout — шапка с поиском и корзиной остаётся. Next сам ставит статус 404 и noindex
export default function NotFound() {
  return <NotFoundView />;
}
