"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import { CountdownTimer } from "@/components/ui/CountdownTimer";
import { motion } from "framer-motion";
import { Product } from "@/data/products";
import { formatPrice } from "@/lib/utils";
import { getProductPricing } from "@/lib/pricing";
import { productImageAlt } from "@/lib/seo";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, RootState, toggleWishlist, openCartDrawer } from "@/store/store";
import { triggerCartToast } from "@/components/commerce/cart-toast";

export function ProductCard({ product }: { product: Product }) {
  const dispatch = useDispatch();
  const wished = useSelector((s: RootState) => s.commerce.wishlist.includes(product.id));
  const primaryImage = product.images?.[0] || "/images/hero_lawn.png";
  const nextImage = product.images?.[1];
  const pricing = getProductPricing(product);

  const addProduct = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const chosenSize = product.sizes?.[0] || "M";
    const chosenColor = product.colors?.[0] || "Standard";

    const sellingPrice = pricing.salePrice ?? product.price;

    dispatch(
      addToCart({
        id: product.id,
        sku: product.sku,
        name: product.name,
        price: sellingPrice,
        category: product.category,
        qty: 1,
        size: chosenSize,
        color: chosenColor,
        image: primaryImage,
      })
    );
    triggerCartToast({
      id: product.id,
      name: product.name,
      image: primaryImage,
      price: pricing.salePrice,
      size: chosenSize,
      color: chosenColor,
    });
    dispatch(openCartDrawer());
  };

  return (
    <motion.article initial={{ opacity: 0, y: 22 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} className="group min-w-0">
      <div className="relative overflow-hidden bg-[#f5f1ee] aspect-[3/4] w-full">
        <Link href={`/product/${product.slug}`} className="block w-full h-full focus-ring">
          <Image
            src={primaryImage}
            alt={productImageAlt(product)}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 320px"
            quality={80}
            loading="lazy"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
            }}
            className={`object-cover transition duration-700 ease-out ${nextImage ? "group-hover:scale-105 group-hover:opacity-0" : "group-hover:scale-105"}`}
          />
          {nextImage && (
            <div className="hidden sm:contents">
              <Image
                src={nextImage}
                alt={`${product.name} alternate view`}
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1280px) 25vw, 320px"
                quality={75}
                loading="lazy"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                }}
                className="object-cover opacity-0 scale-105 transition-all duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
              />
              <span className="pointer-events-none absolute bottom-3 left-3 translate-y-2 bg-background/92 px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[.16em] opacity-0 shadow-sm transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                Next view
              </span>
            </div>
          )}
        </Link>

        {/* Top-Left: Red Discount Percentage Badge & Secondary Ribbon Badge */}
        <div className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3 z-10 flex flex-col items-start gap-1 pointer-events-none">
          {pricing.showBadge && (
            <span className="bg-[#b91c1c] text-white px-2 py-0.5 sm:px-2.5 sm:py-1 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase rounded-[2px] shadow-sm">
              {pricing.discountPercent}% OFF
            </span>
          )}
          {product.badge && product.badge.toLowerCase() !== "sale" && !product.badge.includes("%") && (
            <span className="bg-background/95 text-foreground px-2 py-0.5 sm:px-2.5 sm:py-1 text-[8px] sm:text-[9px] font-semibold uppercase tracking-[.18em] shadow-sm rounded-[2px]">
              {product.badge}
            </span>
          )}
        </div>

        <button className="focus-ring absolute right-2.5 top-2.5 sm:right-3 sm:top-3 grid h-8 w-8 sm:h-10 sm:w-10 place-items-center rounded-full bg-background/92 shadow-sm transition hover:bg-foreground hover:text-background z-10" onClick={() => dispatch(toggleWishlist(product.id))} aria-label={wished ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}><Heart size={16} className="sm:size-[18px]" strokeWidth={1.6} fill={wished ? "currentColor" : "none"} /></button>
        <button className="focus-ring absolute inset-x-3 bottom-3 hidden min-h-11 items-center justify-center gap-2 bg-background/94 px-4 text-[10px] font-semibold uppercase tracking-[.16em] shadow-sm transition hover:bg-foreground hover:text-background md:flex z-10" onClick={addProduct} aria-label={`Add ${product.name} to cart`}><ShoppingBag size={16} strokeWidth={1.6} /> Add to bag</button>
      </div>
      <div className="flex items-start justify-between gap-2 sm:gap-3 py-3 sm:py-4 min-w-0">
        <div className="min-w-0 flex-1">
          <Link href={`/product/${product.slug}`} className="focus-ring font-medium text-xs sm:text-sm sm:leading-6 line-clamp-2 transition hover:text-accent break-words">{product.name}</Link>
          <p className="mt-0.5 sm:mt-1 text-[10px] sm:text-xs uppercase tracking-[.12em] text-muted truncate">{product.category}</p>

          {pricing.isOnSale ? (
            <div className="mt-1.5 sm:mt-2 flex flex-wrap items-baseline gap-1.5 sm:gap-2">
              <span className="text-[11px] sm:text-xs md:text-sm line-through text-muted font-normal">
                {pricing.formattedOriginalPrice}
              </span>
              <span className="text-xs sm:text-sm md:text-base font-bold text-foreground">
                {pricing.formattedSalePrice}
              </span>
            </div>
          ) : (
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm md:text-base font-bold text-foreground">
              {pricing.formattedSalePrice}
            </p>
          )}
          {product.saleEnd && <CountdownTimer endDate={product.saleEnd} size="sm" />}
        </div>
        <div className="flex shrink-0 gap-1 md:hidden"><button className="focus-ring grid h-8 w-8 sm:h-10 sm:w-10 place-items-center border border-line" onClick={addProduct} aria-label={`Add ${product.name} to cart`}><ShoppingBag size={15} strokeWidth={1.6} /></button></div>
      </div>
    </motion.article>
  );
}
