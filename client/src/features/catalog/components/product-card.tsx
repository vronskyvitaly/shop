import { Heart, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Price, Rating } from '@/components/price';
import { ProductImage } from '@/components/product-icon';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { AddToCartButton, FavoriteButton } from '@/features/cart/components/cart-controls';
import type { Product } from '@/lib/api/types';

// Что нужно карточке. Превью в админке передаёт значения формы — товара в базе ещё может не быть
export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'brand' | 'price' | 'oldPrice' | 'stock' | 'icon' | 'imageUrl' | 'rating' | 'reviewsCount'
>;

// preview — карточка для админки «как будет в каталоге»: без ссылок, корзины и избранного
export function ProductCard({ product, preview = false }: { product: ProductCardData; preview?: boolean }) {
  const lowStock = product.stock > 0 && product.stock <= 5;

  return (
    <article className="group flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm transition hover:shadow-md">
      <ToProduct id={product.id} preview={preview} className="relative block">
        <ProductImage
          icon={product.icon}
          src={product.imageUrl}
          alt={product.title}
          className="transition group-hover:scale-[1.02]"
          iconClassName="size-2/5"
        />
        {preview ? (
          <span className="absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-white/90 shadow-sm">
            <Heart className="size-5 text-zinc-500" />
          </span>
        ) : (
          <FavoriteButton product={product as Product} className="absolute top-2 right-2" />
        )}
      </ToProduct>
      <Price price={product.price} oldPrice={product.oldPrice} />
      <ToProduct
        id={product.id}
        preview={preview}
        className="line-clamp-2 min-h-10 text-sm leading-5 text-zinc-800 hover:text-blue-600"
      >
        {product.brand && <span className="font-medium">{product.brand} / </span>}
        {product.title}
      </ToProduct>
      <Rating rating={product.rating} reviewsCount={product.reviewsCount} />
      <p className={`text-xs ${lowStock ? 'text-amber-600' : 'text-zinc-400'}`}>
        {product.stock === 0 ? 'Нет в наличии' : lowStock ? `Осталось ${product.stock} шт.` : 'В наличии'}
      </p>
      <div className="mt-auto pt-1">
        {preview ? (
          <Button className="pointer-events-none w-full" tabIndex={-1} disabled={product.stock === 0}>
            {product.stock === 0 ? (
              'Нет в наличии'
            ) : (
              <>
                <ShoppingCart className="size-4" aria-hidden />В корзину
              </>
            )}
          </Button>
        ) : (
          <AddToCartButton product={product} />
        )}
      </div>
    </article>
  );
}

// Ссылка на товар; в превью — просто блок: товара на витрине ещё нет
function ToProduct({
  id,
  preview,
  className,
  children,
}: {
  id: number;
  preview: boolean;
  className: string;
  children: ReactNode;
}) {
  if (preview) return <div className={className}>{children}</div>;
  return (
    <Link href={`/product/${id}`} className={className}>
      {children}
    </Link>
  );
}

// inline — только карточки, без своей сетки: встают в конец уже показанного списка при догрузке
export function ProductGridSkeleton({ count = 8, inline = false }: { count?: number; inline?: boolean }) {
  const cards = Array.from({ length: count }, (_, i) => (
    <div key={i} className="flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-sm">
      <Skeleton className="aspect-square rounded-xl" />
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-10" />
      <Skeleton className="h-10 rounded-xl" />
    </div>
  ));
  if (inline) return <>{cards}</>;
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{cards}</div>;
}
