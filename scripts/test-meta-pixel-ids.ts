/**
 * Meta Pixel Reliability Test Suite — Sawera Collection
 *
 * Covers all event types, edge cases, and reliability scenarios required by the
 * Phase-2 audit. Run with:
 *   npx tsx scripts/test-meta-pixel-ids.ts
 *
 * Tests do NOT deploy, modify DB records, or touch any Meta configuration.
 */

import assert from "node:assert/strict";
import type { Product } from "../src/data/products";

process.env.NEXT_PUBLIC_META_PIXEL_ID = "4542220069347599";

console.log("==================================================");
console.log("Meta Pixel Reliability Test Suite");
console.log("==================================================");

// ---------------------------------------------------------------------------
// Test infrastructure — mock window + sessionStorage
// ---------------------------------------------------------------------------

type CapturedEvent = { event: string; payload: any };
const capturedEvents: CapturedEvent[] = [];

const sessionStore: Record<string, string> = {};

(global as any).window = {
  fbq: (action: string, event: string, payload?: any) => {
    if (action === "track") capturedEvents.push({ event, payload: payload ?? null });
  },
  sessionStorage: {
    getItem: (key: string) => sessionStore[key] ?? null,
    setItem: (key: string, value: string) => { sessionStore[key] = value; },
    removeItem: (key: string) => { delete sessionStore[key]; },
  },
};

// Dynamic import AFTER window mock so the module captures the reference.
const {
  getCatalogProductId,
  resolveProduct,
  resolveItemCatalogId,
  viewContent,
  addToCart,
  initiateCheckout,
  purchase,
  metaPixelMiddleware,
} = await import("../src/lib/metaPixel");

// ---------------------------------------------------------------------------
// Catalog fixtures
// ---------------------------------------------------------------------------

const mockZarqaa: Product = {
  id: "7a89a3eb-690f-4364-9773-3d39c324878b",
  slug: "zarqaa",
  name: "ZARQAA",
  category: "Festive/Party Wear",
  brand: "Sawera Collection",
  price: 5580,
  salePrice: 4950,   // on sale
  rating: 5,
  reviews: 12,
  colors: ["Black"],
  sizes: ["S", "M", "L", "XL"],
  images: ["/images/zarqaa.webp"],
  description: "Exquisite Festive/Party Wear Kurta Set",
  fabric: "Chiffon",
  stock: 10,
  sku: "PAK-ZARQA-S-1",
};

const mockDilara: Product = {
  id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc",
  slug: "dilara",
  name: "DILARA",
  category: "Daily/Basic Wear",
  brand: "Sawera Collection",
  price: 4950,
  rating: 5,
  reviews: 8,
  colors: ["Pink"],
  sizes: ["S", "M", "L", "XL"],
  images: ["/images/dilara.webp"],
  description: "Ready to wear Kurta Set",
  fabric: "Cambric",
  stock: 10,
  sku: "PAK-DILAR-S-0",
};

const mockNoSku: Product = {
  id: "legacy-uuid-1234-5678",
  slug: "legacy-item",
  name: "Legacy Item",
  category: "Luxury Lawn",
  brand: "Sawera Collection",
  price: 3500,
  rating: 5,
  reviews: 4,
  colors: ["Blue"],
  sizes: ["M"],
  images: ["/images/legacy.webp"],
  description: "Legacy product without an assigned SKU",
  fabric: "Lawn",
  stock: 5,
  // sku intentionally absent
};

const catalog: Product[] = [mockZarqaa, mockDilara, mockNoSku];

// Helpers
const clear = () => { capturedEvents.length = 0; };
const clearSession = () => {
  Object.keys(sessionStore).forEach(k => delete sessionStore[k]);
};

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ❌ ${name}`);
    console.error(`     ${err.message}`);
    failed++;
  }
}

// ===========================================================================
// Test 1 — getCatalogProductId identifier resolution
// ===========================================================================
console.log("\n[Test 1] getCatalogProductId — SKU resolution and strict empty-string guards");

test("Product with SKU returns SKU", () => {
  assert.equal(getCatalogProductId(mockZarqaa), "PAK-ZARQA-S-1");
});
test("Product with different SKU returns its own SKU", () => {
  assert.equal(getCatalogProductId(mockDilara), "PAK-DILAR-S-0");
});
test("Product without SKU returns empty string — MUST NOT send UUID to Meta", () => {
  assert.equal(getCatalogProductId(mockNoSku), "");
});
test("Partial product with slug only returns empty string", () => {
  assert.equal(getCatalogProductId({ slug: "slug-only" }), "");
});
test("Null product returns empty string", () => {
  assert.equal(getCatalogProductId(null), "");
});
test("Undefined product returns empty string", () => {
  assert.equal(getCatalogProductId(undefined), "");
});

// ===========================================================================
// Test 2 — resolveProduct
// ===========================================================================
console.log("\n[Test 2] resolveProduct — lookup by UUID, SKU, slug");

test("Resolves ZARQAA by DB UUID", () => {
  assert.equal(resolveProduct("7a89a3eb-690f-4364-9773-3d39c324878b", catalog)?.name, "ZARQAA");
});
test("Resolves ZARQAA by SKU", () => {
  assert.equal(resolveProduct("PAK-ZARQA-S-1", catalog)?.name, "ZARQAA");
});
test("Resolves ZARQAA by slug", () => {
  assert.equal(resolveProduct("zarqaa", catalog)?.name, "ZARQAA");
});
test("Returns undefined for unknown ID", () => {
  assert.equal(resolveProduct("does-not-exist", catalog), undefined);
});
test("Returns undefined for empty products array", () => {
  assert.equal(resolveProduct("7a89a3eb-690f-4364-9773-3d39c324878b", []), undefined);
});

// ===========================================================================
// Test 3 — resolveItemCatalogId
// ===========================================================================
console.log("\n[Test 3] resolveItemCatalogId — cart item → catalog SKU");

test("Cart item with UUID resolves to product SKU", () => {
  const id = resolveItemCatalogId({ id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 }, catalog);
  assert.equal(id, "PAK-ZARQA-S-1");
});
test("Cart item with line SKU (product not in catalog) uses line SKU", () => {
  const id = resolveItemCatalogId({ id: "unknown-999", sku: "CUSTOM-SKU-999", qty: 1 }, catalog);
  assert.equal(id, "CUSTOM-SKU-999");
});
test("Cart item for no-SKU product returns empty string — no UUID emitted", () => {
  const id = resolveItemCatalogId({ id: mockNoSku.id, qty: 1 }, catalog);
  assert.equal(id, "");
});
test("Fully unknown item with no SKU returns empty string", () => {
  const id = resolveItemCatalogId({ id: "ghost-id-404", qty: 1 }, catalog);
  assert.equal(id, "");
});

// ===========================================================================
// Test 4 — fbq absent (SDK blocked by ad-blocker or not yet mounted)
// ===========================================================================
console.log("\n[Test 4] fbq absent — events silently dropped, app does not throw");

test("ViewContent does not throw when window.fbq is undefined", () => {
  clear();
  const savedFbq = (global as any).window.fbq;
  (global as any).window.fbq = undefined;
  assert.doesNotThrow(() => viewContent(mockZarqaa));
  assert.equal(capturedEvents.length, 0, "No event when fbq absent");
  (global as any).window.fbq = savedFbq;
});
test("AddToCart does not throw when window.fbq is undefined", () => {
  clear();
  const savedFbq = (global as any).window.fbq;
  (global as any).window.fbq = undefined;
  assert.doesNotThrow(() => addToCart(mockZarqaa, 1));
  assert.equal(capturedEvents.length, 0);
  (global as any).window.fbq = savedFbq;
});
test("Purchase does not throw when window.fbq is undefined", () => {
  clear();
  const savedFbq = (global as any).window.fbq;
  (global as any).window.fbq = undefined;
  assert.doesNotThrow(() => purchase({ id: "SAW-NOFBQ", items: [{ id: mockZarqaa.id, sku: mockZarqaa.sku, qty: 1 }], total: 4950 }, catalog));
  assert.equal(capturedEvents.length, 0);
  (global as any).window.fbq = savedFbq;
});

// ===========================================================================
// Test 5 — ViewContent payload
// ===========================================================================
console.log("\n[Test 5] ViewContent — payload verification");

test("ViewContent fires for product with SKU", () => {
  clear();
  viewContent(mockZarqaa);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "ViewContent");
  assert.equal(ev.payload.content_type, "product");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(ev.payload.value, 4950, "salePrice takes priority over price");
  assert.equal(ev.payload.currency, "PKR");
  assert.equal(ev.payload.content_name, "ZARQAA");
});
test("ViewContent does NOT fire for product without SKU", () => {
  clear();
  viewContent(mockNoSku);
  assert.equal(capturedEvents.length, 0, "No event without SKU");
});

// ===========================================================================
// Test 6 — AddToCart payload
// ===========================================================================
console.log("\n[Test 6] AddToCart — payload verification");

test("AddToCart fires for product with SKU (qty 1)", () => {
  clear();
  addToCart(mockZarqaa, 1);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "AddToCart");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(ev.payload.content_type, "product");
  assert.equal(ev.payload.value, 4950 * 1, "value = salePrice × qty");
  assert.equal(ev.payload.currency, "PKR");
  assert.equal(ev.payload.num_items, 1);
});
test("AddToCart value scales correctly with qty 3", () => {
  clear();
  addToCart(mockDilara, 3);
  const ev = capturedEvents[0];
  assert.equal(ev.payload.value, 4950 * 3, "value = price × 3 (DILARA has no salePrice)");
  assert.equal(ev.payload.num_items, 3);
});
test("AddToCart does NOT fire for product without SKU", () => {
  clear();
  addToCart(mockNoSku, 1);
  assert.equal(capturedEvents.length, 0);
});

// ===========================================================================
// Test 7 — InitiateCheckout payload
// ===========================================================================
console.log("\n[Test 7] InitiateCheckout — payload verification");

test("InitiateCheckout fires with correct catalog IDs and num_items", () => {
  clear();
  const cart = [
    { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 },
    { id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc", qty: 2 },
  ];
  initiateCheckout(cart, catalog, 4950 + 4950 * 2);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "InitiateCheckout");
  assert.equal(ev.payload.content_type, "product");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(ev.payload.num_items, 3);
  assert.equal(ev.payload.currency, "PKR");
  assert.equal(ev.payload.value, 14850);
});
test("InitiateCheckout with empty cart does not fire", () => {
  clear();
  initiateCheckout([], catalog, 0);
  assert.equal(capturedEvents.length, 0);
});

// ===========================================================================
// Test 8 — Purchase: successful COD order
// ===========================================================================
console.log("\n[Test 8] Purchase — successful COD order");

test("Purchase fires for valid COD order", () => {
  clear();
  clearSession();
  const order = {
    id: "SAW-COD-100001",
    items: [
      { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1, sku: "PAK-ZARQA-S-1" },
      { id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc", qty: 2, sku: "PAK-DILAR-S-0" },
    ],
    total: 14850,
  };
  purchase(order, catalog);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "Purchase");
  assert.equal(ev.payload.value, 14850);
  assert.equal(ev.payload.currency, "PKR");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(ev.payload.num_items, 3);
  assert.deepEqual(ev.payload.contents, [
    { id: "PAK-ZARQA-S-1", quantity: 1, item_price: 4950 },  // salePrice
    { id: "PAK-DILAR-S-0", quantity: 2, item_price: 4950 },  // regular price
  ]);
});

// ===========================================================================
// Test 9 — Purchase: successful bank/online payment order
// ===========================================================================
console.log("\n[Test 9] Purchase — successful bank/online payment order");

test("Purchase fires for valid bank transfer order with correct total", () => {
  clear();
  clearSession();
  const order = {
    id: "SAW-BANK-200001",
    items: [{ id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc", qty: 1, sku: "PAK-DILAR-S-0" }],
    total: 4950,
  };
  purchase(order, catalog);
  assert.equal(capturedEvents.length, 1);
  assert.equal(capturedEvents[0].event, "Purchase");
  assert.equal(capturedEvents[0].payload.value, 4950);
  assert.equal(capturedEvents[0].payload.currency, "PKR");
  assert.deepEqual(capturedEvents[0].payload.content_ids, ["PAK-DILAR-S-0"]);
});

// ===========================================================================
// Test 10 — Purchase deduplication: reload must NOT re-fire
// ===========================================================================
console.log("\n[Test 10] Purchase deduplication — reload protection via sessionStorage");

test("Second call with same order ID does not fire Purchase again", () => {
  clear();
  clearSession();
  const order = {
    id: "SAW-RELOAD-100001",
    items: [{ id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1, sku: "PAK-ZARQA-S-1" }],
    total: 4950,
  };
  purchase(order, catalog);
  assert.equal(capturedEvents.length, 1, "First purchase fires");
  clear();
  purchase(order, catalog);
  assert.equal(capturedEvents.length, 0, "Reload must not fire Purchase again");
});

// ===========================================================================
// Test 11 — Two separate orders in the same browser session both fire
// ===========================================================================
console.log("\n[Test 11] Two distinct orders in the same session — both must fire once");

test("First distinct order fires Purchase", () => {
  clear();
  clearSession();
  purchase({ id: "SAW-SESSION-A", items: [{ id: mockZarqaa.id, qty: 1, sku: mockZarqaa.sku }], total: 4950 }, catalog);
  assert.equal(capturedEvents.length, 1);
  assert.equal(capturedEvents[0].event, "Purchase");
});
test("Second distinct order fires Purchase (not suppressed by first)", () => {
  clear();
  // sessionStorage still has SAW-SESSION-A — but SAW-SESSION-B is new
  purchase({ id: "SAW-SESSION-B", items: [{ id: mockDilara.id, qty: 1, sku: mockDilara.sku }], total: 4950 }, catalog);
  assert.equal(capturedEvents.length, 1);
  assert.equal(capturedEvents[0].event, "Purchase");
});
test("Reloading first order (SAW-SESSION-A) is suppressed after session B", () => {
  clear();
  purchase({ id: "SAW-SESSION-A", items: [{ id: mockZarqaa.id, qty: 1, sku: mockZarqaa.sku }], total: 4950 }, catalog);
  assert.equal(capturedEvents.length, 0, "SAW-SESSION-A already tracked — no duplicate");
});

// ===========================================================================
// Test 12 — Failed order must not fire Purchase
// ===========================================================================
console.log("\n[Test 12] Failed order — Purchase must NOT fire");

test("Purchase with zero items does not fire", () => {
  clear();
  clearSession();
  purchase({ id: "SAW-FAIL-001", items: [], total: 0 }, catalog);
  assert.equal(capturedEvents.length, 0, "Empty items → no Purchase event");
});
test("Purchase with all no-SKU items does not fire", () => {
  clear();
  clearSession();
  purchase(
    { id: "SAW-FAIL-002", items: [{ id: mockNoSku.id, qty: 1 }], total: 3500 },
    catalog
  );
  assert.equal(capturedEvents.length, 0, "No resolvable SKUs → no Purchase event");
});

// ===========================================================================
// Test 13 — Mixed cart: valid and no-SKU items
// ===========================================================================
console.log("\n[Test 13] Mixed cart — SKU items kept, no-SKU items stripped");

test("InitiateCheckout strips no-SKU items from content_ids", () => {
  clear();
  const mixed = [
    { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 },  // has SKU
    { id: mockNoSku.id, qty: 2 },                             // no SKU
    { id: "ghost-id", qty: 1 },                               // unknown
  ];
  initiateCheckout(mixed, catalog, 12000);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.ok(!ev.payload.content_ids.includes(""), "No empty strings in content_ids");
  assert.ok(!ev.payload.content_ids.includes(mockNoSku.id), "No UUID in content_ids");
  assert.ok(!ev.payload.content_ids.includes("ghost-id"), "No ghost ID in content_ids");
});
test("Purchase with mixed cart keeps only SKU-matched items in contents", () => {
  clear();
  clearSession();
  const mixed = {
    id: "SAW-MIXED-001",
    items: [
      { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 },  // SKU: PAK-ZARQA-S-1
      { id: mockNoSku.id, qty: 2 },                             // no SKU → stripped
    ],
    total: 12000,
  };
  purchase(mixed, catalog);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.deepEqual(ev.payload.contents, [{ id: "PAK-ZARQA-S-1", quantity: 1, item_price: 4950 }]);
});

// ===========================================================================
// Test 14 — salePrice takes priority over price in item_price
// ===========================================================================
console.log("\n[Test 14] Price resolution — salePrice takes priority");

test("Purchase item_price uses salePrice when set", () => {
  clear();
  clearSession();
  purchase({ id: "SAW-SALE-001", items: [{ id: mockZarqaa.id, qty: 1, sku: mockZarqaa.sku }], total: 4950 }, catalog);
  assert.equal(capturedEvents[0].payload.contents[0].item_price, 4950, "salePrice 4950, not price 5580");
});
test("Purchase item_price uses price when salePrice absent", () => {
  clear();
  clearSession();
  purchase({ id: "SAW-NOSALE-001", items: [{ id: mockDilara.id, qty: 1, sku: mockDilara.sku }], total: 4950 }, catalog);
  assert.equal(capturedEvents[0].payload.contents[0].item_price, 4950);
});

// ===========================================================================
// Test 15 — Purchase with item SKU on cart line (catalog not yet loaded)
// ===========================================================================
console.log("\n[Test 15] Purchase with sku on cart item (empty products catalog)");

test("Purchase fires via item.sku fallback when product catalog is empty", () => {
  clear();
  clearSession();
  // Simulate the middleware firing before catalog hydration: state.products = []
  const order = {
    id: "SAW-EARLYLOAD-001",
    items: [
      { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1, sku: "PAK-ZARQA-S-1" },
    ],
    total: 4950,
  };
  purchase(order, []); // empty catalog — falls back to item.sku
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "Purchase");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  // item_price will be 0 because product can't be resolved from empty catalog
  assert.equal(ev.payload.contents[0].item_price, 0, "item_price 0 when product not in catalog");
});
test("Purchase is suppressed when catalog empty AND item has no sku", () => {
  clear();
  clearSession();
  const order = {
    id: "SAW-NOSKU-EMPTY-001",
    items: [{ id: "some-uuid-without-sku", qty: 1 }],  // no sku field
    total: 3500,
  };
  purchase(order, []);
  assert.equal(capturedEvents.length, 0, "No SKU anywhere → no event");
});

// ===========================================================================
// Test 16 — Production Reliability Gate: Minimal Runtime Fixes
// ===========================================================================
console.log("\n[Test 16] Production Reliability Gate — End-to-End Runtime Fixes");

const { configureStore: createTestStore, createSlice: createTestSlice } = await import("@reduxjs/toolkit");

function makeStore(initialProducts: Product[] = []) {
  const slice = createTestSlice({
    name: "commerce",
    initialState: {
      cart: [] as any[],
      products: initialProducts,
      wishlist: [] as string[],
    },
    reducers: {
      addToCart: (state, action) => {
        state.cart.push(action.payload);
      },
      createOrder: (state, action) => {
        // order created
      },
    },
  });
  return createTestStore({
    reducer: { commerce: slice.reducer },
    middleware: (getDefault) => getDefault().concat(metaPixelMiddleware),
  });
}

// 1. AddToCart when Redux products array is empty but payload SKU exists
test("AddToCart fires when Redux products array is empty but payload SKU exists", () => {
  clear();
  const testStore = makeStore([]); // empty products
  testStore.dispatch({
    type: "commerce/addToCart",
    payload: {
      id: "prod-123",
      sku: "PAK-ZARQA-S-1",
      name: "ZARQAA",
      price: 4950,
      category: "Luxury Lawn",
      qty: 1,
    },
  });
  assert.equal(capturedEvents.length, 1);
  assert.equal(capturedEvents[0].event, "AddToCart");
  assert.deepEqual(capturedEvents[0].payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(capturedEvents[0].payload.value, 4950);
  assert.equal(capturedEvents[0].payload.num_items, 1);
});

// 2. AddToCart when product SKU is missing (must NOT fire, zero events)
test("AddToCart is suppressed when product SKU is missing", () => {
  clear();
  const testStore = makeStore([]);
  testStore.dispatch({
    type: "commerce/addToCart",
    payload: {
      id: "prod-no-sku",
      sku: "", // or undefined
      name: "No SKU Item",
      price: 3500,
      qty: 1,
    },
  });
  assert.equal(capturedEvents.length, 0, "No event without SKU");
});

// 3. AddToCart from homepage product card (payload with id, sku, name, price, category)
test("AddToCart from homepage product card fires correctly with complete metadata", () => {
  clear();
  const testStore = makeStore([]); // homepage starts with empty Redux products
  testStore.dispatch({
    type: "commerce/addToCart",
    payload: {
      id: "7a89a3eb-690f-4364-9773-3d39c324878b",
      sku: "PAK-ZARQA-S-1",
      name: "ZARQAA",
      price: 4950,
      category: "Luxury Lawn",
      qty: 1,
      size: "M",
      color: "Black",
      image: "/images/hero_lawn.png",
    },
  });
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "AddToCart");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(ev.payload.content_name, "ZARQAA");
  assert.equal(ev.payload.content_category, "Luxury Lawn");
  assert.equal(ev.payload.value, 4950);
  assert.equal(ev.payload.currency, "PKR");
});

// 4. AddToCart from product detail page (payload with id, sku, name, price, category, size, color)
test("AddToCart from product detail page fires correctly with complete metadata", () => {
  clear();
  const testStore = makeStore([mockZarqaa]); // detail page has hydrated Zarqaa
  testStore.dispatch({
    type: "commerce/addToCart",
    payload: {
      id: mockZarqaa.id,
      sku: mockZarqaa.sku,
      name: mockZarqaa.name,
      price: 4950,
      category: mockZarqaa.category,
      qty: 2,
      size: "L",
      color: "Black",
      image: "/images/hero_lawn.png",
    },
  });
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "AddToCart");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(ev.payload.value, 4950 * 2);
  assert.equal(ev.payload.num_items, 2);
});

// 5. InitiateCheckout with empty Redux products and valid cart SKUs
test("InitiateCheckout fires with empty Redux products and valid cart line SKUs", () => {
  clear();
  const cartWithSkus = [
    { id: "uuid-1", sku: "PAK-ZARQA-S-1", name: "ZARQAA", qty: 1, price: 4950 },
    { id: "uuid-2", sku: "PAK-DILAR-S-0", name: "DILARA", qty: 2, price: 4950 },
  ];
  initiateCheckout(cartWithSkus, [], 14850); // empty products array
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "InitiateCheckout");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(ev.payload.content_name, "ZARQAA, DILARA");
  assert.equal(ev.payload.num_items, 3);
  assert.equal(ev.payload.value, 14850);
  assert.equal(ev.payload.currency, "PKR");
});

// 6. Mixed cart containing valid and invalid SKU items (skips invalid, fires for valid)
test("InitiateCheckout skips invalid items and fires for valid SKU items", () => {
  clear();
  const mixedCart = [
    { id: "valid-1", sku: "PAK-ZARQA-S-1", name: "ZARQAA", qty: 1 },
    { id: "invalid-2", sku: "", name: "No SKU Item", qty: 1 },
  ];
  initiateCheckout(mixedCart, [], 8450);
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(ev.payload.num_items, 1, "Only valid SKU item counted");
});

// 7. Purchase with valid order item SKUs and empty Redux products
test("Purchase fires with valid order item SKUs and empty Redux products", () => {
  clear();
  clearSession();
  const order = {
    id: "SAW-EMPTY-PROD-001",
    items: [
      { id: "uuid-zarqaa", sku: "PAK-ZARQA-S-1", name: "ZARQAA", qty: 1, price: 4950 },
      { id: "uuid-dilara", sku: "PAK-DILAR-S-0", name: "DILARA", qty: 2, price: 4950 },
    ],
    total: 14850,
  };
  purchase(order, []); // empty Redux products catalog
  assert.equal(capturedEvents.length, 1);
  const ev = capturedEvents[0];
  assert.equal(ev.event, "Purchase");
  assert.deepEqual(ev.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(ev.payload.value, 14850);
  assert.equal(ev.payload.currency, "PKR");
  assert.equal(ev.payload.num_items, 3);
  assert.deepEqual(ev.payload.contents, [
    { id: "PAK-ZARQA-S-1", quantity: 1, item_price: 4950 },
    { id: "PAK-DILAR-S-0", quantity: 2, item_price: 4950 },
  ]);
});

// 8. Failed order does not fire Purchase
test("Failed order with empty items does not fire Purchase", () => {
  clear();
  clearSession();
  purchase({ id: "SAW-FAILED-ORDER", items: [], total: 0 }, []);
  assert.equal(capturedEvents.length, 0, "Failed/empty order must not fire");
});

// 9. Two separate genuine orders do not suppress each other
test("Two separate genuine orders in same session both fire once", () => {
  clear();
  clearSession();
  const order1 = {
    id: "SAW-ORDER-GENUINE-1",
    items: [{ id: "1", sku: "PAK-ZARQA-S-1", qty: 1, price: 4950 }],
    total: 4950,
  };
  const order2 = {
    id: "SAW-ORDER-GENUINE-2",
    items: [{ id: "2", sku: "PAK-DILAR-S-0", qty: 1, price: 4950 }],
    total: 4950,
  };
  purchase(order1, []);
  assert.equal(capturedEvents.length, 1, "Order 1 fires");
  clear();
  purchase(order2, []);
  assert.equal(capturedEvents.length, 1, "Order 2 fires without being suppressed by Order 1");
});

// 10. Existing deduplication remains intact (page refresh)
test("Existing deduplication remains intact on page refresh", () => {
  clear();
  const reloadOrder2 = {
    id: "SAW-ORDER-GENUINE-2",
    items: [{ id: "2", sku: "PAK-DILAR-S-0", qty: 1, price: 4950 }],
    total: 4950,
  };
  purchase(reloadOrder2, []);
  assert.equal(capturedEvents.length, 0, "Duplicate order ID is suppressed");
});

// ===========================================================================
// Summary
// ===========================================================================
console.log("\n==================================================");
if (failed === 0) {
  console.log(`ALL ${passed} TESTS PASSED ✅`);
} else {
  console.log(`${passed} passed, ${failed} FAILED ❌`);
}
console.log("==================================================");

if (failed > 0) process.exit(1);
