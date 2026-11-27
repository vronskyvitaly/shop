import { baseApi } from '@/lib/api/base-api';
import type {
  Banner,
  BannerBody,
  Category,
  Order,
  Page,
  Product,
  ProductsQuery,
  ReplyTemplate,
  Role,
  StockFilter,
  User,
} from '@/lib/api/types';
import type { OrderStatus } from '@/lib/order-status';
import type { StaffRole } from '@/lib/staff';

export interface AdminStats {
  productsCount: number;
  hiddenCount: number;
  usersCount: number;
  ordersCount: number;
  ordersByStatus: Partial<Record<OrderStatus, number>>;
  revenue: number;
  lowStock: { id: number; title: string; icon: string; imageUrl: string | null; stock: number }[];
  recentOrders: (Order & { user: { email: string; name: string | null } })[];
  pendingReviews: number; // отзывы на модерации
}

export type ProductBody = {
  title: string;
  description: string;
  brand: string | null;
  price: number;
  oldPrice: number | null;
  stock: number;
  icon: string;
  imageUrl: string | null; // ссылка из uploadProductImage; null — без фото
  categoryId: number;
  isActive: boolean;
};

// Сотрудники склада и доставки и приглашения для них (страницы «Склад» и «Доставка»)
export type StaffMember = Pick<User, 'id' | 'email' | 'name' | 'createdAt'> & {
  // Пароль сброшен, сотрудник ещё не задал новый: ссылка действует до expiresAt
  passwordReset: { expiresAt: string } | null;
  // Сотрудник сам попросил новый пароль — ждёт, что администратор сбросит и пришлёт ссылку
  resetRequestedAt: string | null;
};
// Страница сотрудника: devices — на скольких устройствах он сейчас вошёл
export type StaffProfile = StaffMember & {
  role: StaffRole;
  devices: number;
  lastLoginAt: string | null;
};
// token — для ссылки /reset/<token>, виден только в этом ответе
export type PasswordResetResult = { token: string; expiresAt: string };
export interface StaffInvite {
  id: number;
  email: string;
  name: string;
  role: StaffRole;
  expiresAt: string;
  createdAt: string;
}
export type StaffInviteBody = { email: string; name: string; role: StaffRole };
// token виден только в этом ответе: из него собирается ссылка /invite/<token>
export type StaffInviteResult = { invite: StaffInvite; token: string };

// Изменение товара видно и в админке, и на витрине (каталог, карточка, корзина, избранное)
const PRODUCT_TAGS = ['AdminProducts', 'AdminStats', 'Products', 'Categories', 'Cart', 'Favorites'] as const;

// Баннеры видны и в админке, и в карусели на главной
const BANNER_TAGS = ['AdminBanners', 'Banners'] as const;

export const adminApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getAdminStats: build.query<AdminStats, void>({
      query: () => '/admin/stats',
      providesTags: ['AdminStats'],
    }),

    // ───────── Товары ─────────
    getAdminProducts: build.query<Page<Product>, ProductsQuery & { stock?: StockFilter }>({
      query: (params) => ({ url: '/admin/products', params }),
      providesTags: ['AdminProducts'],
    }),
    getAdminProduct: build.query<Product, number>({
      query: (id) => `/admin/products/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Product', id }],
    }),
    // Фото товара в S3: в ответе ссылка, форма сохраняет её в imageUrl вместе с товаром
    uploadProductImage: build.mutation<{ url: string }, File>({
      query: (file) => {
        const body = new FormData();
        body.append('file', file);
        return { url: '/admin/products/images', method: 'POST', body };
      },
    }),
    createProduct: build.mutation<Product, ProductBody>({
      query: (body) => ({ url: '/admin/products', method: 'POST', body }),
      invalidatesTags: (product) => (product ? [...PRODUCT_TAGS] : []),
    }),
    updateProduct: build.mutation<Product, { id: number; body: Partial<ProductBody> }>({
      query: ({ id, body }) => ({ url: `/admin/products/${id}`, method: 'PATCH', body }),
      invalidatesTags: (_result, error, { id }) => (error ? [] : [...PRODUCT_TAGS, { type: 'Product', id }]),
    }),
    deleteProduct: build.mutation<void, number>({
      query: (id) => ({ url: `/admin/products/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error, id) => (error ? [] : [...PRODUCT_TAGS, { type: 'Product', id }]),
    }),

    // ───────── Категории ─────────
    createCategory: build.mutation<Category, Omit<Category, 'id'>>({
      query: (body) => ({ url: '/admin/categories', method: 'POST', body }),
      invalidatesTags: (category) => (category ? ['Categories'] : []),
    }),
    updateCategory: build.mutation<Category, Category>({
      query: ({ id, ...body }) => ({ url: `/admin/categories/${id}`, method: 'PATCH', body }),
      invalidatesTags: (category) => (category ? ['Categories', 'Products', 'AdminProducts'] : []),
    }),
    deleteCategory: build.mutation<void, number>({
      query: (id) => ({ url: `/admin/categories/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error) => (error ? [] : ['Categories']),
    }),

    // ───────── Заказы ─────────
    getAdminOrders: build.query<Page<Order>, { status?: OrderStatus; page?: number }>({
      query: (params) => ({ url: '/admin/orders', params }),
      providesTags: ['AdminOrders'],
    }),
    getAdminOrder: build.query<Order, number>({
      query: (id) => `/admin/orders/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Order', id }],
    }),
    updateOrderStatus: build.mutation<Order, { id: number; status: OrderStatus; comment?: string }>({
      query: ({ id, ...body }) => ({ url: `/admin/orders/${id}/status`, method: 'PATCH', body }),
      invalidatesTags: (_result, error, { id }) =>
        error ? [] : ['AdminOrders', 'AdminStats', { type: 'Order', id }, 'Products', 'AdminProducts'],
    }),

    // ───────── Баннеры ─────────
    getAdminBanners: build.query<Banner[], void>({
      query: () => '/admin/banners',
      providesTags: ['AdminBanners'],
    }),
    getAdminBanner: build.query<Banner, number>({
      query: (id) => `/admin/banners/${id}`,
      providesTags: ['AdminBanners'],
    }),
    createBanner: build.mutation<Banner, BannerBody>({
      query: (body) => ({ url: '/admin/banners', method: 'POST', body }),
      invalidatesTags: (banner) => (banner ? [...BANNER_TAGS] : []),
    }),
    updateBanner: build.mutation<Banner, { id: number; body: Partial<BannerBody> }>({
      query: ({ id, body }) => ({ url: `/admin/banners/${id}`, method: 'PATCH', body }),
      invalidatesTags: (banner) => (banner ? [...BANNER_TAGS] : []),
    }),
    deleteBanner: build.mutation<void, number>({
      query: (id) => ({ url: `/admin/banners/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error) => (error ? [] : [...BANNER_TAGS]),
    }),
    // ids — в новом порядке. Список в кеше меняем сразу, не дожидаясь ответа: стрелки ↑↓ срабатывают мгновенно
    reorderBanners: build.mutation<Banner[], number[]>({
      query: (ids) => ({ url: '/admin/banners/order', method: 'PUT', body: { ids } }),
      async onQueryStarted(ids, { dispatch, queryFulfilled }) {
        const patch = dispatch(
          adminApi.util.updateQueryData('getAdminBanners', undefined, (banners) =>
            ids.map((id) => banners.find((b) => b.id === id)).filter((b) => b !== undefined),
          ),
        );
        queryFulfilled.catch(patch.undo);
      },
      invalidatesTags: ['Banners'],
    }),

    // ───────── Шаблоны ответов ─────────
    getReplyTemplates: build.query<ReplyTemplate[], void>({
      query: () => '/admin/reply-templates',
      providesTags: ['ReplyTemplates'],
    }),
    createReplyTemplate: build.mutation<ReplyTemplate, Omit<ReplyTemplate, 'id'>>({
      query: (body) => ({ url: '/admin/reply-templates', method: 'POST', body }),
      invalidatesTags: (template) => (template ? ['ReplyTemplates'] : []),
    }),
    updateReplyTemplate: build.mutation<ReplyTemplate, ReplyTemplate>({
      query: ({ id, ...body }) => ({ url: `/admin/reply-templates/${id}`, method: 'PATCH', body }),
      invalidatesTags: (template) => (template ? ['ReplyTemplates'] : []),
    }),
    deleteReplyTemplate: build.mutation<void, number>({
      query: (id) => ({ url: `/admin/reply-templates/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error) => (error ? [] : ['ReplyTemplates']),
    }),

    // ───────── Пользователи ─────────
    getAdminUsers: build.query<Page<User & { ordersCount: number }>, { search?: string; page?: number }>({
      query: (params) => ({ url: '/admin/users', params }),
      providesTags: ['AdminUsers'],
    }),
    updateUserRole: build.mutation<User, { id: number; role: Role }>({
      query: ({ id, role }) => ({ url: `/admin/users/${id}/role`, method: 'PATCH', body: { role } }),
      invalidatesTags: (_result, error) => (error ? [] : ['AdminUsers', 'Staff']),
    }),

    // ───────── Сотрудники склада и доставки ─────────
    getStaff: build.query<{ members: StaffMember[]; invites: StaffInvite[] }, StaffRole>({
      query: (role) => ({ url: '/admin/staff', params: { role } }),
      providesTags: (_result, _error, role) => [{ type: 'Staff', id: role }],
    }),
    inviteStaff: build.mutation<StaffInviteResult, StaffInviteBody>({
      query: (body) => ({ url: '/admin/staff/invites', method: 'POST', body }),
      invalidatesTags: (_result, error, { role }) => (error ? [] : [{ type: 'Staff', id: role }]),
    }),
    renewStaffInvite: build.mutation<StaffInviteResult, { id: number; role: StaffRole }>({
      query: ({ id }) => ({ url: `/admin/staff/invites/${id}/renew`, method: 'POST' }),
      invalidatesTags: (_result, error, { role }) => (error ? [] : [{ type: 'Staff', id: role }]),
    }),
    revokeStaffInvite: build.mutation<void, { id: number; role: StaffRole }>({
      query: ({ id }) => ({ url: `/admin/staff/invites/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, error, { role }) => (error ? [] : [{ type: 'Staff', id: role }]),
    }),
    getStaffMember: build.query<StaffProfile, number>({
      query: (id) => `/admin/staff/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Staff', id: `member-${id}` }],
    }),
    resetStaffPassword: build.mutation<PasswordResetResult, { id: number; role: StaffRole }>({
      query: ({ id }) => ({ url: `/admin/staff/${id}/password-reset`, method: 'POST' }),
      invalidatesTags: (_result, error, { id, role }) =>
        error
          ? []
          : [
              { type: 'Staff', id: role },
              { type: 'Staff', id: `member-${id}` },
            ],
    }),
  }),
});

export const {
  useGetAdminStatsQuery,
  useGetAdminProductsQuery,
  useGetAdminProductQuery,
  useUploadProductImageMutation,
  useCreateProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useGetAdminOrdersQuery,
  useGetAdminOrderQuery,
  useUpdateOrderStatusMutation,
  useGetAdminBannersQuery,
  useGetAdminBannerQuery,
  useCreateBannerMutation,
  useUpdateBannerMutation,
  useDeleteBannerMutation,
  useReorderBannersMutation,
  useGetReplyTemplatesQuery,
  useCreateReplyTemplateMutation,
  useUpdateReplyTemplateMutation,
  useDeleteReplyTemplateMutation,
  useGetAdminUsersQuery,
  useUpdateUserRoleMutation,
  useGetStaffQuery,
  useInviteStaffMutation,
  useRenewStaffInviteMutation,
  useRevokeStaffInviteMutation,
  useResetStaffPasswordMutation,
  useGetStaffMemberQuery,
} = adminApi;
