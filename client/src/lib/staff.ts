import type { Role } from '@/lib/api/types';

// Сборщик и курьер работают только на своей доске: каталога, корзины и заказов у них нет.
// Купить что-то для себя — со своего личного аккаунта (на сервере это же — CustomersOnlyGuard)
export type StaffRole = Extract<Role, 'PICKER' | 'COURIER'>;

export const STAFF_HOME: Record<StaffRole, string> = {
  PICKER: '/warehouse',
  COURIER: '/delivery',
};

export const isStaff = (role: Role | undefined): role is StaffRole => role === 'PICKER' || role === 'COURIER';

// Куда сотруднику можно заходить, кроме своей доски
const STAFF_PAGES = ['/profile', '/invite', '/reset'];

export const staffCanOpen = (role: StaffRole, pathname: string) =>
  [STAFF_HOME[role], ...STAFF_PAGES].some((page) => pathname === page || pathname.startsWith(`${page}/`));
