import { formatPrice } from "@/lib/utils";

/**
 * Shared pricing calculation and discount engine for Sawera Collection.
 *
 * Rules:
 * 1. An item is on sale if a genuine original price exists that is strictly greater than the selling price.
 *    - Standard e-commerce model: `compareAt` is original price, `price` is current selling price.
 *    - Explicit salePrice model: `price` is original price, `salePrice` is current selling price.
 * 2. Formula: discount percentage = Math.round(((originalPrice - salePrice) / originalPrice) * 100).
 * 3. Discount percentage must be strictly between 1% and 99% (no 0%, negative, or >=100%).
 * 4. The badge is displayed when on sale AND not explicitly disabled (e.g. `showSaleBadge !== false` and no `hide-sale-badge` in tags).
 */

export interface ProductPricing {
  originalPrice: number | null;
  salePrice: number;
  discountPercent: number;
  isOnSale: boolean;
  showBadge: boolean;
  formattedOriginalPrice: string | null;
  formattedSalePrice: string;
}

export function calculateDiscountPercent(originalPrice: number, salePrice: number): number {
  if (!Number.isFinite(originalPrice) || !Number.isFinite(salePrice)) return 0;
  if (originalPrice <= 0 || salePrice <= 0 || originalPrice <= salePrice) return 0;
  const pct = Math.round(((originalPrice - salePrice) / originalPrice) * 100);
  return pct > 0 && pct < 100 ? pct : 0;
}

export function getProductPricing(product: {
  price?: number | null;
  compareAt?: number | null;
  salePrice?: number | null;
  tags?: string[] | null;
  showSaleBadge?: boolean;
}): ProductPricing {
  const currentPrice = typeof product.price === "number" && Number.isFinite(product.price) && product.price > 0 ? product.price : 0;
  const compareAt = typeof product.compareAt === "number" && Number.isFinite(product.compareAt) && product.compareAt > 0 ? product.compareAt : null;
  const explicitSalePrice = typeof product.salePrice === "number" && Number.isFinite(product.salePrice) && product.salePrice > 0 ? product.salePrice : null;

  let originalPrice: number | null = null;
  let effectiveSalePrice = currentPrice;

  // Case 1: Standard model (compareAt > price)
  if (compareAt !== null && compareAt > currentPrice && currentPrice > 0) {
    originalPrice = compareAt;
    effectiveSalePrice = currentPrice;
  }
  // Case 2: Explicit salePrice model (salePrice < price)
  else if (explicitSalePrice !== null && explicitSalePrice < currentPrice && explicitSalePrice > 0) {
    originalPrice = currentPrice;
    effectiveSalePrice = explicitSalePrice;
  }

  const isOnSale = originalPrice !== null && originalPrice > effectiveSalePrice && effectiveSalePrice > 0;
  const discountPercent = isOnSale && originalPrice !== null ? calculateDiscountPercent(originalPrice, effectiveSalePrice) : 0;

  // Check visibility flags
  const tagsList = Array.isArray(product.tags) ? product.tags : [];
  const isExplicitlyHidden =
    product.showSaleBadge === false ||
    tagsList.includes("hide-sale-badge") ||
    tagsList.includes("no-sale-badge");

  const showBadge = isOnSale && discountPercent > 0 && !isExplicitlyHidden;

  return {
    originalPrice: isOnSale && discountPercent > 0 ? originalPrice : null,
    salePrice: effectiveSalePrice,
    discountPercent,
    isOnSale: isOnSale && discountPercent > 0,
    showBadge,
    formattedOriginalPrice: isOnSale && discountPercent > 0 && originalPrice !== null ? formatPrice(originalPrice) : null,
    formattedSalePrice: formatPrice(effectiveSalePrice),
  };
}
