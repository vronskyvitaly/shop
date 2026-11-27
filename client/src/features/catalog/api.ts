import { baseApi } from '@/lib/api/base-api';
import type { Banner, CategoryWithCount, OwnReview, Page, Product, ProductsQuery, Review } from '@/lib/api/types';

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // Только видимые сейчас: включённые и в периоде показа
    getBanners: build.query<Banner[], void>({
      query: () => '/banners',
      providesTags: ['Banners'],
    }),

    getCategories: build.query<CategoryWithCount[], void>({
      query: () => '/categories',
      providesTags: ['Categories'],
    }),

    // Каталог с бесконечной подгрузкой: страницы с сервера копятся в одном кеше на комбинацию фильтров,
    // «Назад» показывает уже загруженный список мгновенно. Следующая страница есть, пока page < pages
    getCatalog: build.infiniteQuery<Page<Product>, Omit<ProductsQuery, 'page'>, number>({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage) => (lastPage.page < lastPage.pages ? lastPage.page + 1 : undefined),
      },
      query: ({ queryArg, pageParam }) => ({ url: '/products', params: { ...queryArg, page: pageParam } }),
      providesTags: ['Products'],
    }),

    getProduct: build.query<Product, number>({
      query: (id) => `/products/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Product', id }],
    }),

    getReviews: build.query<Review[], number>({
      query: (productId) => `/products/${productId}/reviews`,
      providesTags: (_result, _error, productId) => [{ type: 'Reviews', id: productId }],
    }),

    // Можно ли оставить отзыв (только после получения товара) и свой отзыв, если он уже есть
    getReviewEligibility: build.query<{ canReview: boolean; purchased: boolean; review: OwnReview | null }, number>({
      query: (productId) => `/products/${productId}/reviews/eligibility`,
      providesTags: (_result, _error, productId) => [{ type: 'Reviews', id: productId }, 'MyReviews'],
    }),
  }),
});

export const {
  useGetBannersQuery,
  useGetCategoriesQuery,
  useGetCatalogInfiniteQuery,
  useGetProductQuery,
  useGetReviewsQuery,
  useGetReviewEligibilityQuery,
} = catalogApi;
