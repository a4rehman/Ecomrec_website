import assert from "node:assert/strict";
import type { Product } from "../src/data/products";

process.env.NEXT_PUBLIC_META_PIXEL_ID = "4542220069347599";

console.log("--------------------------------------------------");
console.log("Meta Pixel Catalog ID Verification Test Suite");
console.log("--------------------------------------------------");

// Mock Window fbq tracker
const capturedEvents: Array<{ event: string; payload: any }> = [];

(global as any).window = {
  fbq: (action: string, event: string, payload: any) => {
    if (action === "track") {
      capturedEvents.push({ event, payload });
    }
  }
};

const {
  getCatalogProductId,
  resolveProduct,
  resolveItemCatalogId,
  viewContent,
  addToCart,
  initiateCheckout,
  purchase
} = await import("../src/lib/metaPixel.ts");

const mockZarqaa: Product = {
  id: "7a89a3eb-690f-4364-9773-3d39c324878b",
  slug: "zarqaa",
  name: "ZARQAA",
  category: "Festive/Party Wear",
  brand: "Sawera Collection",
  price: 5580,
  rating: 5,
  reviews: 12,
  colors: ["Black"],
  sizes: ["S", "M", "L", "XL"],
  images: ["/images/zarqaa.webp"],
  description: "Exquisite Festive/Party Wear Kurta Set",
  fabric: "Chiffon",
  stock: 10,
  sku: "PAK-ZARQA-S-1"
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
  sku: "PAK-DILAR-S-0"
};

const mockProductWithoutSku: Product = {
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
  stock: 5
};

const catalog: Product[] = [mockZarqaa, mockDilara, mockProductWithoutSku];

// 1. Test getCatalogProductId
console.log("\n[Test 1] getCatalogProductId identifier resolution:");
{
  const zarqaaId = getCatalogProductId(mockZarqaa);
  assert.equal(zarqaaId, "PAK-ZARQA-S-1", "ZARQAA must emit PAK-ZARQA-S-1");
  console.log("  ✓ ZARQAA correctly returns SKU:", zarqaaId);

  const dilaraId = getCatalogProductId(mockDilara);
  assert.equal(dilaraId, "PAK-DILAR-S-0", "DILARA must emit PAK-DILAR-S-0");
  console.log("  ✓ DILARA correctly returns SKU:", dilaraId);

  const noSkuId = getCatalogProductId(mockProductWithoutSku);
  assert.equal(noSkuId, "", "Missing SKU must return empty string");
  console.log("  ✓ Product without SKU correctly returns empty string");

  const fallbackSlug = getCatalogProductId({ slug: "slug-only-product" });
  assert.equal(fallbackSlug, "", "Product with slug only must return empty string");
  console.log("  ✓ Product with slug only correctly returns empty string");

  const nullId = getCatalogProductId(null);
  assert.equal(nullId, "", "Null product must return empty string");
  console.log("  ✓ Null product safely returns empty string");
}

// 2. Test resolveProduct and resolveItemCatalogId
console.log("\n[Test 2] resolveProduct and resolveItemCatalogId from cart/order schemas:");
{
  // Resolving by database UUID (what cart items store)
  const resolvedByUuid = resolveProduct("7a89a3eb-690f-4364-9773-3d39c324878b", catalog);
  assert.equal(resolvedByUuid?.name, "ZARQAA");
  console.log("  ✓ Resolved ZARQAA from database UUID");

  // Resolving by SKU
  const resolvedBySku = resolveProduct("PAK-ZARQA-S-1", catalog);
  assert.equal(resolvedBySku?.name, "ZARQAA");
  console.log("  ✓ Resolved ZARQAA from SKU");

  // Cart item containing only database UUID -> extracts SKU
  const cartItem = { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 2 };
  const catalogId = resolveItemCatalogId(cartItem, catalog);
  assert.equal(catalogId, "PAK-ZARQA-S-1", "Cart item with UUID must resolve to product's SKU");
  console.log("  ✓ Cart item with UUID '7a89a3eb...' resolved to catalog SKU:", catalogId);

  // Cart item without matching product in list, but has line SKU
  const unlistedCartItemWithSku = { id: "unknown-id", sku: "CUSTOM-SKU-999", qty: 1 };
  const customSkuCatalogId = resolveItemCatalogId(unlistedCartItemWithSku, catalog);
  assert.equal(customSkuCatalogId, "CUSTOM-SKU-999");
  console.log("  ✓ Cart item with line SKU fallback resolved to line SKU:", customSkuCatalogId);

  // Cart item completely unknown -> safely returns empty string
  const unknownCartItem = { id: "fallback-id-404", qty: 1 };
  const fallbackId = resolveItemCatalogId(unknownCartItem, catalog);
  assert.equal(fallbackId, "");
  console.log("  ✓ Unknown cart item without SKU correctly returns empty string");
}

// 3. Test ViewContent Event
console.log("\n[Test 3] ViewContent Event:");
{
  capturedEvents.length = 0;
  viewContent(mockZarqaa);
  assert.equal(capturedEvents.length, 1);
  const event = capturedEvents[0];
  assert.equal(event.event, "ViewContent");
  assert.equal(event.payload.content_type, "product");
  assert.deepEqual(event.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(event.payload.value, 5580);
  assert.equal(event.payload.currency, "PKR");
  console.log("  ✓ ViewContent emitted:", JSON.stringify(event.payload));
}

// 4. Test AddToCart Event
console.log("\n[Test 4] AddToCart Event:");
{
  capturedEvents.length = 0;
  addToCart(mockZarqaa, 2);
  assert.equal(capturedEvents.length, 1);
  const event = capturedEvents[0];
  assert.equal(event.event, "AddToCart");
  assert.equal(event.payload.content_type, "product");
  assert.deepEqual(event.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.equal(event.payload.value, 5580 * 2);
  assert.equal(event.payload.num_items, 2);
  assert.equal(event.payload.currency, "PKR");
  console.log("  ✓ AddToCart emitted:", JSON.stringify(event.payload));
}

// 5. Test InitiateCheckout Event
console.log("\n[Test 5] InitiateCheckout Event:");
{
  capturedEvents.length = 0;
  // Cart items send database UUIDs (standard cart schema)
  const cart = [
    { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 },
    { id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc", qty: 2 }
  ];
  initiateCheckout(cart, catalog, 5580 + 4950 * 2);
  assert.equal(capturedEvents.length, 1);
  const event = capturedEvents[0];
  assert.equal(event.event, "InitiateCheckout");
  assert.equal(event.payload.content_type, "product");
  assert.deepEqual(event.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(event.payload.num_items, 3);
  assert.equal(event.payload.value, 15480);
  assert.equal(event.payload.currency, "PKR");
  console.log("  ✓ InitiateCheckout emitted:", JSON.stringify(event.payload));
}

// 6. Test Purchase Event
console.log("\n[Test 6] Purchase Event:");
{
  capturedEvents.length = 0;
  const order = {
    id: "SAW-TEST-999",
    items: [
      { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 },
      { id: "9177e7e5-a870-4ebe-ab16-ddcac32222dc", qty: 1 }
    ],
    total: 10530
  };
  purchase(order, catalog);
  assert.equal(capturedEvents.length, 1);
  const event = capturedEvents[0];
  assert.equal(event.event, "Purchase");
  assert.equal(event.payload.content_type, "product");
  assert.deepEqual(event.payload.content_ids, ["PAK-ZARQA-S-1", "PAK-DILAR-S-0"]);
  assert.equal(event.payload.value, 10530);
  assert.equal(event.payload.currency, "PKR");
  assert.equal(event.payload.num_items, 2);
  assert.deepEqual(event.payload.contents, [
    { id: "PAK-ZARQA-S-1", quantity: 1, item_price: 5580 },
    { id: "PAK-DILAR-S-0", quantity: 1, item_price: 4950 }
  ]);
  console.log("  ✓ Purchase emitted:", JSON.stringify(event.payload));
}

// 7. Test Missing SKU Hardening (Never emit UUIDs, slugs, or empty strings to Meta)
console.log("\n[Test 7] Missing SKU Hardening (No UUIDs/slugs/empty IDs emitted):");
{
  capturedEvents.length = 0;
  // Product with no SKU should return ""
  assert.equal(getCatalogProductId(mockProductWithoutSku), "");
  assert.equal(resolveItemCatalogId({ id: mockProductWithoutSku.id }, catalog), "");

  // Single product events must NOT fire when SKU cannot be resolved
  viewContent(mockProductWithoutSku);
  addToCart(mockProductWithoutSku, 1);
  initiateCheckout([{ id: mockProductWithoutSku.id, qty: 1 }], catalog, 3500);
  purchase({ id: "SAW-TEST-NOSKU", items: [{ id: mockProductWithoutSku.id, qty: 1 }], total: 3500 }, catalog);

  assert.equal(capturedEvents.length, 0);
  console.log("  ✓ No events emitted with UUIDs/slugs or empty IDs when SKU is missing");
}

// 8. Test Mixed Cart & Order (Valid SKU items retained, missing SKU items safely stripped)
console.log("\n[Test 8] Mixed Cart & Order with Unresolved / SKU-less Items:");
{
  capturedEvents.length = 0;
  const mixedCart = [
    { id: "7a89a3eb-690f-4364-9773-3d39c324878b", qty: 1 }, // Zarqaa (has SKU)
    { id: "unknown-uuid-9999", qty: 1 },                    // Unresolved item (no SKU)
    { id: mockProductWithoutSku.id, qty: 2 }               // Catalog item without SKU
  ];

  initiateCheckout(mixedCart, catalog, 12000);
  assert.equal(capturedEvents.length, 1);
  const checkoutEvent = capturedEvents[0];
  assert.equal(checkoutEvent.event, "InitiateCheckout");
  assert.deepEqual(checkoutEvent.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.ok(!checkoutEvent.payload.content_ids.includes(""));
  assert.ok(!checkoutEvent.payload.content_ids.includes("unknown-uuid-9999"));
  assert.ok(!checkoutEvent.payload.content_ids.includes("legacy-uuid-1234-5678"));
  console.log("  ✓ InitiateCheckout stripped unresolvable IDs and kept only valid catalog SKU:", checkoutEvent.payload.content_ids);

  capturedEvents.length = 0;
  const mixedOrder = {
    id: "SAW-TEST-MIXED-1",
    items: mixedCart,
    total: 12000
  };
  purchase(mixedOrder, catalog);
  assert.equal(capturedEvents.length, 1);
  const purchaseEvent = capturedEvents[0];
  assert.equal(purchaseEvent.event, "Purchase");
  assert.deepEqual(purchaseEvent.payload.content_ids, ["PAK-ZARQA-S-1"]);
  assert.deepEqual(purchaseEvent.payload.contents, [
    { id: "PAK-ZARQA-S-1", quantity: 1, item_price: 5580 }
  ]);
  console.log("  ✓ Purchase contents cleanly filtered out items without SKUs:", purchaseEvent.payload.contents);
}

console.log("\n--------------------------------------------------");
console.log("ALL TESTS PASSED SUCCESSFULLY! (8/8)");
console.log("--------------------------------------------------");
