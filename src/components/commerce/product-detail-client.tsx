"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { Heart, ZoomIn, Ruler } from "lucide-react";
import { Product, resolveProductSizeChart } from "@/data/products";
import { Button } from "@/components/ui/button";
import { formatPrice, normalizeCategory } from "@/lib/utils";
import { getProductPricing } from "@/lib/pricing";
import { productImageAlt } from "@/lib/seo";
import { useDispatch, useSelector } from "react-redux";
import { addToCart, RootState, toggleWishlist, viewProduct, openCartDrawer } from "@/store/store";
import { triggerCartToast } from "@/components/commerce/cart-toast";
import { useRouter } from "next/navigation";
import { ProductCard } from "./product-card";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { ProductImageZoomModal } from "@/components/commerce/product-image-zoom-modal";
import { SizeChartModal } from "@/components/commerce/size-chart-modal";
import Link from "next/link";

export function ProductDetailClient({ initialProduct, slug }: { initialProduct?: Product; slug: string }) {
  const { products, priceTier } = useSelector((s: RootState) => s.commerce);
  const product = initialProduct || products.find((p) => p.slug === slug);

  if (!product) {
    return (
      <div className="container-lux py-24 text-center">
        <p className="text-muted mb-4 font-serif text-2xl">Looking for Sawera creations...</p>
        <Link href="/shop" className="text-accent underline uppercase tracking-wider text-xs font-semibold">
          Back to collections
        </Link>
      </div>
    );
  }

  return <ProductDetailContent product={product} priceTier={priceTier} products={products} />;
}

function getProductOccasion(category: string) {
  const map: Record<string, string> = {
    "bridal & couture": "Weddings, mehndi and bridal events",
    "festive chiffon": "Eid, festive gatherings and evening formals",
    "luxury lawn": "Daytime formals and elegant summer events",
    "printed lawn": "Everyday wear and casual summer outings",
    "winter festive": "Winter formals and festive evenings",
    "everyday essentials": "Casual daily wear and office style",
    sale: "Everyday wear and special occasions"
  };
  return map[normalizeCategory(category)] || "Versatile occasions, from casual to formal";
}

function getProductSeason(category: string) {
  const map: Record<string, string> = {
    "luxury lawn": "Summer",
    "printed lawn": "Summer",
    "winter festive": "Winter",
    "festive chiffon": "All season",
    "bridal & couture": "All season",
    "everyday essentials": "All season",
    sale: "All season"
  };
  return map[normalizeCategory(category)] || "All season";
}

function ProductDetailContent({ product, priceTier, products }: { product: Product; priceTier: string; products: Product[] }) {
  const pricing = getProductPricing(product);
  const galleryImages = product.images && product.images.length > 0 ? product.images : ["/images/hero_lawn.png"];
  const [image, setImage] = useState(galleryImages[0]);
  const [size, setSize] = useState(product.sizes[0]);
  const [color, setColor] = useState(product.colors[0]);
  const [isZoomOpen, setIsZoomOpen] = useState(false);
  const [isSizeChartOpen, setIsSizeChartOpen] = useState(false);
  const sizeChart = useMemo(() => resolveProductSizeChart(product), [product]);
  const dispatch = useDispatch();
  const wished = useSelector((s: RootState) => s.commerce.wishlist.includes(product.id));
  const recentlyViewedIds = useSelector((s: RootState) => s.commerce.recentlyViewed);

  const relatedProducts = useMemo(() => {
    const normCat = normalizeCategory(product.category);
    const sameCategory = products.filter((p) => p.id !== product.id && normalizeCategory(p.category) === normCat);
    const priceTierFiltered = products.filter(
      (p) =>
        p.id !== product.id &&
        normalizeCategory(p.category) !== normCat &&
        (priceTier === "premium" ? p.price >= 5000 : priceTier === "simple" ? p.price < 5000 : true)
    );
    return [...sameCategory, ...priceTierFiltered].slice(0, 4);
  }, [products, product.id, product.category, priceTier]);

  const recentlyViewed = useMemo(
    () =>
      recentlyViewedIds
        .filter((id) => id !== product.id)
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, products, product.id]
  );

  const handleColorChange = (c: string) => {
    setColor(c);
    const idx = product.colors.indexOf(c);
    if (idx !== -1 && galleryImages[idx]) {
      setImage(galleryImages[idx]);
    }
  };

  const handleImageClick = (src: string) => {
    setImage(src);
    const idx = galleryImages.indexOf(src);
    if (idx !== -1 && product.colors[idx]) {
      setColor(product.colors[idx]);
    }
  };

  useEffect(() => {
    // Reset selections on product change
    const initialImages = product.images && product.images.length > 0 ? product.images : ["/images/hero_lawn.png"];
    setImage(initialImages[0]);
    setSize(product.sizes[0]);
    setColor(product.colors[0]);
    
    dispatch(viewProduct(product));
  }, [dispatch, product.id, product]);


  const router = useRouter();

  const handleAddToCart = () => {
    const sellingPrice = pricing.salePrice ?? product.price;
    dispatch(
      addToCart({
        id: product.id,
        sku: product.sku,
        name: product.name,
        price: sellingPrice,
        category: product.category,
        qty: 1,
        size,
        color,
        image: image || galleryImages[0],
      })
    );
    triggerCartToast({
      id: product.id,
      name: product.name,
      image: image || galleryImages[0],
      price: pricing.salePrice,
      size,
      color,
    });
    dispatch(openCartDrawer());
  };

  const handleBuyNow = () => {
    const sellingPrice = pricing.salePrice ?? product.price;
    dispatch(
      addToCart({
        id: product.id,
        sku: product.sku,
        name: product.name,
        price: sellingPrice,
        category: product.category,
        qty: 1,
        size,
        color,
        image: image || galleryImages[0],
      })
    );
    router.push("/checkout");
  };

  return (
    <section className="container-lux py-12">
      <Breadcrumbs
        items={[
          { name: "Home", href: "/" },
          { name: "Shop", href: "/shop" },
          { name: product.category, href: `/shop?category=${encodeURIComponent(product.category)}` },
          { name: product.name, href: `/product/${product.slug}` }
        ]}
      />
      <div className="grid gap-8 lg:gap-10 lg:grid-cols-[1.15fr_.85fr] min-w-0">
        <div className="grid gap-4 md:grid-cols-[96px_1fr] min-w-0">
          <div className="order-2 flex gap-2.5 overflow-x-auto max-w-full pb-2 no-scrollbar md:order-1 md:flex-col md:overflow-visible md:pb-0">
            {galleryImages.map((src, index) => (
              <button
                className={`focus-ring relative aspect-square w-16 sm:w-20 md:w-24 shrink-0 overflow-hidden border transition ${image === src ? "border-accent ring-1 ring-accent" : "border-line"}`}
                aria-label={`View ${product.name} image ${index + 1}`}
                aria-pressed={image === src}
                onClick={() => handleImageClick(src)}
                key={`${src}-${index}`}
              >
                <Image
                  src={src}
                  alt={productImageAlt(product)}
                  fill
                  sizes="(max-width: 768px) 80px, 96px"
                  className="object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                  }}
                />
              </button>
            ))}
          </div>
          <div
            onClick={() => setIsZoomOpen(true)}
            className="group relative order-1 aspect-[3/4] sm:aspect-[4/5] w-full overflow-hidden bg-neutral-100 md:order-2 cursor-zoom-in"
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setIsZoomOpen(true);
              }
            }}
            aria-label={`Zoom in on ${product.name}`}
          >
            <Image
              src={image || "/images/hero_lawn.png"}
              alt={productImageAlt(product)}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 55vw"
              className="object-cover transition duration-500 group-hover:scale-105"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
              }}
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsZoomOpen(true);
              }}
              aria-label="Click to zoom image"
              className="glass absolute bottom-3 right-3 sm:bottom-5 sm:right-5 flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-3 text-xs sm:text-sm transition-transform duration-200 group-hover:scale-105 text-foreground cursor-pointer"
            >
              <ZoomIn size={15} /> Click to zoom
            </button>
          </div>
        </div>
        <div className="min-w-0 lg:sticky lg:top-32 lg:h-fit">
          <p className="tracked-luxury text-xs text-accent">{product.category}</p>
          <h1 className="mt-3 font-serif text-3xl sm:text-4xl md:text-5xl lg:text-6xl break-words leading-tight">{product.name}</h1>

          {pricing.isOnSale ? (
            <div className="mt-4 sm:mt-6 flex flex-wrap items-baseline gap-2.5">
              <span className="text-base sm:text-lg line-through text-muted font-normal">
                {pricing.formattedOriginalPrice}
              </span>
              <span className="text-2xl sm:text-3xl font-bold text-foreground">
                {pricing.formattedSalePrice}
              </span>
              {pricing.showBadge && (
                <span className="rounded-[3px] bg-[#b91c1c] px-2.5 py-0.5 text-xs font-bold text-white uppercase tracking-wider">
                  {pricing.discountPercent}% OFF
                </span>
              )}
            </div>
          ) : (
            <p className="mt-4 sm:mt-6 text-2xl sm:text-3xl font-bold text-foreground">
              {pricing.formattedSalePrice}
            </p>
          )}
          <p className="mt-4 sm:mt-6 text-sm sm:text-base leading-7 sm:leading-8 text-muted break-words">{product.description}</p>

          <div className="mt-8">
            <p className="mb-3 tracked-luxury text-xs">Color</p>
            <div className="flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <button
                  key={c}
                  onClick={() => handleColorChange(c)}
                  className={`focus-ring border px-4 py-2 text-sm transition ${color === c ? "border-foreground bg-foreground text-background" : "border-line hover:border-accent"}`}
                  aria-pressed={color === c}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between mb-3">
              <p className="tracked-luxury text-xs">Size</p>
              {sizeChart && (
                <button
                  type="button"
                  onClick={() => setIsSizeChartOpen(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-muted hover:text-foreground transition-colors cursor-pointer group focus-ring py-0.5"
                  aria-label="Open size chart"
                >
                  <Ruler size={13} className="stroke-[1.75] text-accent group-hover:text-foreground transition-colors" />
                  <span className="underline underline-offset-4 decoration-muted/40 group-hover:decoration-foreground font-medium">
                    Size Chart
                  </span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  className={`focus-ring min-w-12 border px-4 py-2 text-sm transition ${size === s ? "border-foreground bg-foreground text-background" : "border-line hover:border-accent"}`} aria-pressed={size === s}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <Button
              className="flex-1 min-h-[44px]"
              onClick={handleAddToCart}
            >
              Add to Cart
            </Button>
            <Button variant="outline" onClick={() => dispatch(toggleWishlist(product.id))} className="min-h-[44px]">
              <Heart size={16} fill={wished ? "currentColor" : "none"} /> Wishlist
            </Button>
          </div>
          <Button
            className="mt-3 w-full bg-accent border-accent text-white hover:bg-foreground min-h-[44px]"
            onClick={handleBuyNow}
          >
            Buy Now
          </Button>
          <div className="mt-8 border-t border-line pt-6 text-sm leading-7 text-muted">
            {product.fabric && product.fabric.toLowerCase() !== "not specified" && (
              <p>Fabric: {product.fabric}</p>
            )}
            <p>Stock: {product.stock} pieces available</p>
            <p>Shipping: 2-4 business days domestic / 9-14 days international</p>
            <p>
              <Link href="/shop" className="text-accent underline">View all {product.category}</Link>
            </p>
          </div>

          <div className="mt-8 border-t border-line pt-6">
            <h2 className="tracked-luxury text-xs text-accent font-semibold mb-4">Product Details &amp; Care</h2>
            <dl className="grid gap-3 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Fabric</dt>
                <dd className="text-foreground break-words">{product.fabric && product.fabric.toLowerCase() !== "not specified" ? product.fabric : "Premium lawn / chiffon"}</dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Design</dt>
                <dd className="text-foreground break-words">{product.description}</dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Colors</dt>
                <dd className="text-foreground break-words">{product.colors.join(", ")}</dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Occasion</dt>
                <dd className="text-foreground break-words">{getProductOccasion(product.category)}</dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Season</dt>
                <dd className="text-foreground break-words">{getProductSeason(product.category)}</dd>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-1 sm:gap-2">
                <dt className="text-muted font-medium">Care</dt>
                <dd className="text-foreground break-words">Dry clean only. Store in breathable cotton fabric to protect embroidery. Avoid direct sunlight and harsh detergents.</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
      <section className="mt-14 sm:mt-20">
        <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl">Related Products</h2>
        <p className="mt-2 text-xs sm:text-sm text-muted">More {product.category} suits and similar styles from the Sawera Collection.</p>
        <div className="mt-6 sm:mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
          {relatedProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {recentlyViewed.length > 0 && (
        <section className="mt-14 sm:mt-20">
          <h2 className="font-serif text-3xl sm:text-4xl md:text-5xl">Recently Viewed</h2>
          <div className="mt-6 sm:mt-8 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {recentlyViewed.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
          <ProductImageZoomModal
        isOpen={isZoomOpen}
        onClose={() => setIsZoomOpen(false)}
        images={galleryImages}
        initialIndex={galleryImages.indexOf(image) >= 0 ? galleryImages.indexOf(image) : 0}
        productName={product.name}
      />
      <SizeChartModal
        isOpen={isSizeChartOpen}
        onClose={() => setIsSizeChartOpen(false)}
        sizeChart={sizeChart}
        productName={product.name}
      />
    </section>
  );
}
