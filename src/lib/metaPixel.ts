import type { Middleware } from "@reduxjs/toolkit";
import type { Product } from "@/data/products";

export const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID;

const CURRENCY = "PKR";

declare global {
  interface Window {
    fbq?: (...args: any[]) => void;
    _fbq?: unknown;
  }
}

/**
 * Returns the exact canonical catalog identifier for a product matching Meta Catalog 1407431100959494.
 * Uses product.sku exclusively because the Meta catalog is indexed by SKU (e.g. 'PAK-ZARQA-S-1').
 * Returns "" for products without a SKU — the caller must guard on this and suppress the event.
 * Never send DB UUIDs, slugs, or arbitrary strings as content_ids: they will not match the catalog.
 */
export function getCatalogProductId(product?: Partial<Product> | null): string {
  if (!product) return "";
  const sku = typeof product.sku === "string" ? product.sku.trim() : "";
  return sku;
}

/**
 * Resolves a cart/order item identifier to its actual Product record in the catalog.
 * Matches by product.id, product.sku, or product.slug.
 */
export function resolveProduct(
  itemId: string,
  products: Product[]
): Product | undefined {
  if (!itemId || !Array.isArray(products) || products.length === 0) return undefined;
  const needle = itemId.trim().toLowerCase();
  return products.find(
    (p) =>
      (p.id && p.id.trim().toLowerCase() === needle) ||
      (p.sku && p.sku.trim().toLowerCase() === needle) ||
      (p.slug && p.slug.trim().toLowerCase() === needle)
  );
}

/**
 * Resolves a cart/order line item to its canonical catalog product ID.
 * Priority: product record's SKU → item's own SKU field.
 * Returns "" when no SKU can be resolved — the caller must guard and suppress the event.
 * Never falls back to item.id (a DB UUID): UUIDs do not match the Meta catalog.
 */
export function resolveItemCatalogId(
  item: { id: string; sku?: string; [key: string]: any },
  products: Product[]
): string {
  if (typeof item.sku === "string" && item.sku.trim()) {
    return item.sku.trim();
  }
  const product = resolveProduct(item.id, products);
  if (product) {
    const catalogId = getCatalogProductId(product);
    if (catalogId) return catalogId;
  }
  return "";
}

/**
 * Safe fbq wrapper. No-ops on the server or when the pixel is not configured.
 * With the synchronous queue stub installed in the root layout, window.fbq is
 * always defined before any React useEffect can fire — this wrapper therefore
 * never needs a retry. If fbq is somehow absent (e.g., a browser extension
 * blocking the pixel), the call is silently dropped. Analytics must never
 * throw or break the application.
 */
function fbq(...args: any[]) {
  if (typeof window === "undefined" || !META_PIXEL_ID) return;
  if (!window.fbq) return;
  window.fbq(...args);
}

const productPrice = (product: Product) => (product.salePrice && product.salePrice > 0 ? product.salePrice : product.price);

/** Standard Meta `PageView` event. */
export function pageView() {
  fbq("track", "PageView");
}

/** Standard Meta `ViewContent` event (product page). */
export function viewContent(product: Product) {
  const contentId = getCatalogProductId(product);
  if (!contentId) return;

  fbq("track", "ViewContent", {
    content_type: "product",
    content_ids: [contentId],
    content_name: product.name,
    content_category: product.category,
    value: productPrice(product),
    currency: CURRENCY
  });
}

export type AddToCartItem =
  | Product
  | {
      id: string;
      sku?: string;
      name?: string;
      category?: string;
      price?: number;
      salePrice?: number;
    };

/** Standard Meta `AddToCart` event. */
export function addToCart(productOrItem: AddToCartItem, quantity = 1) {
  let contentId = "";
  if ("sku" in productOrItem && typeof productOrItem.sku === "string") {
    contentId = productOrItem.sku.trim();
  }
  if (!contentId) return;

  const quantityNum = Math.max(1, Number(quantity) || 1);
  const name = productOrItem.name || "Product";
  const category = "category" in productOrItem && productOrItem.category ? productOrItem.category : "Luxury Lawn";
  const unitPrice =
    "salePrice" in productOrItem && typeof productOrItem.salePrice === "number" && productOrItem.salePrice > 0
      ? productOrItem.salePrice
      : (typeof productOrItem.price === "number" ? productOrItem.price : 0);

  fbq("track", "AddToCart", {
    content_type: "product",
    content_ids: [contentId],
    content_name: name,
    content_category: category,
    value: unitPrice * quantityNum,
    currency: CURRENCY,
    num_items: quantityNum
  });
}

/** Standard Meta `AddToWishlist` event. */
export function addToWishlist(product: Product) {
  const contentId = getCatalogProductId(product);
  if (!contentId) return;

  fbq("track", "AddToWishlist", {
    content_type: "product",
    content_ids: [contentId],
    content_name: product.name,
    content_category: product.category,
    value: productPrice(product),
    currency: CURRENCY
  });
}

/** Standard Meta `Search` event. */
export function search(query: string) {
  const q = (query || "").trim();
  if (!q) return;
  fbq("track", "Search", { search_string: q });
}

/** Standard Meta `InitiateCheckout` event. */
export function initiateCheckout(
  cart: { id: string; qty: number; sku?: string; name?: string; price?: number }[],
  products: Product[],
  value: number
) {
  if (!cart || !cart.length) return;

  const resolvedItems = cart.map((item) => {
    const product = resolveProduct(item.id, products);
    const contentId = resolveItemCatalogId(item, products);
    return {
      contentId,
      name: product?.name || item.name,
      qty: item.qty || 1
    };
  });

  const validItems = resolvedItems.filter((i) => Boolean(i.contentId));
  const contentIds = Array.from(new Set(validItems.map((i) => i.contentId)));
  if (!contentIds.length) return;

  fbq("track", "InitiateCheckout", {
    content_type: "product",
    content_ids: contentIds,
    content_name: validItems
      .map((i) => i.name)
      .filter(Boolean)
      .join(", "),
    num_items: validItems.reduce((total, i) => total + (i.qty || 1), 0),
    value,
    currency: CURRENCY
  });
}

const TRACKED_PURCHASES_KEY = "sawera_pixel_tracked_purchases";

function isPurchaseTracked(orderId?: string): boolean {
  if (typeof window === "undefined" || !orderId) return false;
  try {
    const raw = window.sessionStorage.getItem(TRACKED_PURCHASES_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(orderId);
  } catch {
    return false;
  }
}

function markPurchaseTracked(orderId?: string): void {
  if (typeof window === "undefined" || !orderId) return;
  try {
    const raw = window.sessionStorage.getItem(TRACKED_PURCHASES_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!list.includes(orderId)) {
      list.push(orderId);
      window.sessionStorage.setItem(TRACKED_PURCHASES_KEY, JSON.stringify(list));
    }
  } catch {
    // Gracefully handle storage quota or disabled storage
  }
}

/** Standard Meta `Purchase` event with product-level contents and order-level idempotency. */
export function purchase(
  order: { id?: string; items: { id: string; qty: number; sku?: string; price?: number; name?: string }[]; total: number },
  products: Product[]
) {
  if (order.id && isPurchaseTracked(order.id)) {
    return;
  }

  if (!order.items || !order.items.length) return;

  const contents = order.items
    .map((item) => {
      const product = resolveProduct(item.id, products);
      const catalogId = resolveItemCatalogId(item, products);
      if (!catalogId) return null;
      const itemPrice = product ? productPrice(product) : (typeof item.price === "number" ? item.price : 0);
      return {
        id: catalogId,
        quantity: item.qty || 1,
        item_price: itemPrice
      };
    })
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const contentIds = Array.from(new Set(contents.map((c) => c.id).filter(Boolean)));
  if (!contentIds.length) return;

  fbq("track", "Purchase", {
    content_type: "product",
    value: order.total,
    currency: CURRENCY,
    content_ids: contentIds,
    content_name: order.items
      .map((item) => resolveProduct(item.id, products)?.name || item.name)
      .filter(Boolean)
      .join(", "),
    num_items: contents.reduce((total, i) => total + (i.quantity || 1), 0),
    contents
  });

  if (order.id) {
    markPurchaseTracked(order.id);
  }
}

/** Standard Meta `CompleteRegistration` event. */
export function completeRegistration() {
  fbq("track", "CompleteRegistration", { content_name: "register" });
}

/** Standard Meta `Contact` event. */
export function contact() {
  fbq("track", "Contact", { content_category: "contact_form" });
}

/** Standard Meta `Lead` event. */
export function lead() {
  fbq("track", "Lead", { content_category: "newsletter" });
}

/**
 * Redux middleware that fires Meta events from existing store actions so the
 * tracking is centralized (no duplicated calls scattered across components).
 */
export const metaPixelMiddleware: Middleware =
  (storeApi) =>
  (next) =>
  (action) => {
    const result = next(action);
    if (typeof window === "undefined") return result;

    const type = (action as { type?: string })?.type ?? "";
    if (!type.startsWith("commerce/")) return result;

    try {
      const state = (storeApi.getState() as {
        commerce: { products: Product[]; wishlist: string[] };
      }).commerce;

      if (type === "commerce/addToCart") {
        const payload = (action as {
          payload: {
            id: string;
            qty: number;
            sku?: string;
            name?: string;
            price?: number;
            category?: string;
          };
        }).payload;
        const product = resolveProduct(payload.id, state.products);
        if (product) {
          addToCart(product, payload.qty || 1);
        } else if (payload && typeof payload.sku === "string" && payload.sku.trim()) {
          addToCart(
            {
              id: payload.id,
              sku: payload.sku,
              name: payload.name || "Product",
              category: payload.category || "Luxury Lawn",
              price: payload.price || 0,
            },
            payload.qty || 1
          );
        }
      } else if (type === "commerce/toggleWishlist") {
        const id = (action as { payload: string }).payload;
        if (state.wishlist.includes(id)) {
          const product = resolveProduct(id, state.products);
          if (product) addToWishlist(product);
        }
      } else if (type === "commerce/viewProduct") {
        const payload = (action as { payload: string | Product }).payload;
        const product =
          typeof payload === "object" && payload !== null
            ? (payload as Product)
            : resolveProduct(payload as string, state.products);
        if (product) viewContent(product);
      } else if (type === "commerce/createOrder") {
        const order = (action as {
          payload: { id?: string; items: { id: string; qty: number; sku?: string }[]; total: number };
        }).payload;
        if (order && order.items && order.items.length > 0) {
          purchase(order, state.products);
        }
      }
    } catch {
      // analytics must never break the application
    }

    return result;
  };

