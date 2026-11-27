'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { isStaff, STAFF_HOME, staffCanOpen } from '@/lib/staff';
import { useGetMeQuery } from './api';

// Сборщик и курьер видят только свою доску и профиль: каталог, корзина и заказы — не для рабочего аккаунта.
// Любую другую страницу (главную, товар, корзину…) заменяем их доской. Монтируется в корневом layout
export function StaffRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me } = useGetMeQuery();
  const role = me?.role;

  useEffect(() => {
    if (isStaff(role) && !staffCanOpen(role, pathname)) router.replace(STAFF_HOME[role]);
  }, [role, pathname, router]);

  return null;
}
