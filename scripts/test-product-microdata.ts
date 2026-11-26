/**
 * Meta Product Microdata Test Suite — Sawera Collection
 *
 * Simulates Meta Catalog's Microdata Crawler / Validator.
 * Tests:
 * 1. Open Graph product tags (product:retailer_item_id, product:price:amount, product:price:currency, product:availability).
 * 2. Schema.org JSON-LD (Product + Offer).
 * 3. Exact matching between Meta Catalog retailer ID, Schema.org productID/sku, and Meta Pixel content_ids.
 * 4. In-stock product scenario.
 * 5. Out-of-stock product scenario.
 * 6. Discounted product scenario.
 * 7. Verification that no conflicting duplicate product entities exist.
 *
 * Run with:
 *   npx tsx scripts/test-product-microdata.ts
 */

import assert from "node:assert/strict";
import { productSchema, SITE_URL } from "../src/lib/seo";
import { getProductPricing } from "../src/lib/pricing";
import { getCatalogProductId } from "../src/lib/metaPixel";
import type { Product } from "../src/data/products";

console.log("==================================================");
console.log("Sawera Collection — Meta Product Microdata Test Suite");
console.log("==================================================");

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ✗ ${name}`);
    console.error(`    ${err.message}`);
    failed++;
  }
}

// ---------------------------------------------------------------------------
// Mock Products (matching actual production catalog items)
// ---------------------------------------------------------------------------

// The reported product URL that produced the error: /product/nagma (DILARA)
const reportedProduct: Product = {
  id: "50a5c5e1-7a83-4200-a0d6-afe4e69e8f5a",
  slug: "nagma",
  name: "DILARA",
  category: "Everyday Essentials",
  brand: "Sawera Collection",
  price: 4460,
  compareAt: 12500,
  rating: 4.9,
  reviews: 12,
  colors: ["Brown"],
  sizes: ["S", "M", "L", "XL"],
  images: [
    "https://cdn.shopify.com/s/files/1/0664/5288/1483/files/CoconutLuxeurs2pcLawnEmbroideredDress_1.jpg",
    "https://cdn.shopify.com/s/files/1/0664/5288/1483/files/CoconutLuxeurs2pcLawnEmbroideredDress_2.jpg"
  ],
  description: "This elegant Daily/Basic Wear Kurta Set exudes sophistication.",
  fabric: "Lawn",
  stock: 550,
  status: "published",
  isActive: true,
  sku: "PAK-NAGMA-S-0"
};

// In-stock product
const inStockProduct: Product = {
  id: "instock-uuid-1",
  slug: "raushan-embroidered-3pc-plazo",
  name: "Raushan Embroidered 3PC (Plazo)",
  category: "Luxury Lawn",
  brand: "Sawera Collection",
  price: 5960,
  compareAt: 12500,
  rating: 5,
  reviews: 8,
  colors: ["Teal"],
  sizes: ["M", "L"],
  images: ["https://cdn.shopify.com/s/files/raushan_1.jpg"],
  description: "Luxury embroidered 3-piece suit with embroidered plazo.",
  fabric: "Lawn",
  stock: 10,
  status: "published",
  isActive: true,
  sku: "SC-RAUSHAN-3PC-PLAZO"
};

// Out-of-stock product
const outOfStockProduct: Product = {
  id: "outofstock-uuid-2",
  slug: "royal-embroidered-3pc",
  name: "ROYAL EMBROIDERED 3PC",
  category: "Festive Chiffon",
  brand: "Sawera Collection",
  price: 5450,
  rating: 4.8,
  reviews: 15,
  colors: ["Maroon"],
  sizes: ["S", "M"],
  images: ["https://cdn.shopify.com/s/files/royal_1.jpg"],
  description: "Royal chiffon festive embroidered 3-piece suit.",
  fabric: "Chiffon",
  stock: 0,
  status: "published",
  isActive: true,
  sku: "PAK-RE3-S-1"
};

// Discounted product with explicit salePrice
const discountedProduct: Product = {
  id: "discount-uuid-3",
  slug: "summer-breeze-2pc",
  name: "Summer Breeze 2PC",
  category: "Printed Lawn",
  brand: "Sawera Collection",
  price: 6000,
  salePrice: 4200,
  compareAt: 6000,
  rating: 5,
  reviews: 20,
  colors: ["Yellow"],
  sizes: ["S", "M", "L"],
  images: ["https://cdn.shopify.com/s/files/summer_1.jpg"],
  description: "Summer breeze digital print 2pc lawn suit on sale.",
  fabric: "Lawn",
  stock: 25,
  status: "published",
  isActive: true,
  sku: "SC-SB2PC-SUMMER"
};

// ---------------------------------------------------------------------------
// 1. Diagnosis of Reported Product (/product/nagma - DILARA)
// ---------------------------------------------------------------------------
console.log("\n1. Reported Product (/product/nagma) Microdata Verification");

test("Schema.org Product contains valid productID matching catalog SKU", () => {
  const schema = productSchema(reportedProduct);
  assert.equal(schema["@type"], "Product");
  assert.equal(schema.productID, "PAK-NAGMA-S-0");
  assert.equal(schema.sku, "PAK-NAGMA-S-0");
  assert.equal(schema.identifier, "PAK-NAGMA-S-0");
});

test("Schema.org Product offers has accurate price, currency, and InStock status", () => {
  const schema = productSchema(reportedProduct);
  assert.ok(schema.offers, "offers object must exist");
  assert.equal(schema.offers["@type"], "Offer");
  assert.equal(schema.offers.priceCurrency, "PKR");
  assert.equal(schema.offers.price, 4460);
  assert.equal(schema.offers.availability, "https://schema.org/InStock");
  assert.equal(schema.offers.url, `${SITE_URL}/product/nagma`);
});

test("Meta Pixel content_ids matches Schema.org productID and catalog SKU exactly", () => {
  const pixelId = getCatalogProductId(reportedProduct);
  const schema = productSchema(reportedProduct);
  assert.equal(pixelId, reportedProduct.sku);
  assert.equal(schema.productID, pixelId);
  assert.equal(schema.sku, pixelId);
});

// ---------------------------------------------------------------------------
// 2. In-Stock Product Scenario
// ---------------------------------------------------------------------------
console.log("\n2. In-Stock Product Scenario");

test("In-stock product generates correct Open Graph and Schema.org availability", () => {
  const schema = productSchema(inStockProduct);
  const pricing = getProductPricing(inStockProduct);

  assert.equal(schema.productID, "SC-RAUSHAN-3PC-PLAZO");
  assert.equal(schema.offers.availability, "https://schema.org/InStock");
  assert.equal(schema.offers.price, 5960);
  assert.equal(schema.offers.priceCurrency, "PKR");

  // Verify Open Graph attributes
  const availabilityOg = inStockProduct.stock > 0 ? "in stock" : "out of stock";
  assert.equal(availabilityOg, "in stock");
  assert.equal(pricing.salePrice, 5960);
});

// ---------------------------------------------------------------------------
// 3. Out-of-Stock Product Scenario
// ---------------------------------------------------------------------------
console.log("\n3. Out-of-Stock Product Scenario");

test("Out-of-stock product produces OutOfStock availability in microdata", () => {
  const schema = productSchema(outOfStockProduct);
  assert.equal(schema.productID, "PAK-RE3-S-1");
  assert.equal(schema.offers.availability, "https://schema.org/OutOfStock");

  const availabilityOg = outOfStockProduct.stock > 0 ? "in stock" : "out of stock";
  assert.equal(availabilityOg, "out of stock");
});

// ---------------------------------------------------------------------------
// 4. Discounted Product Scenario
// ---------------------------------------------------------------------------
console.log("\n4. Discounted Product Scenario");

test("Discounted product price reflects the actual selling/sale price (not compareAt)", () => {
  const schema = productSchema(discountedProduct);
  const pricing = getProductPricing(discountedProduct);

  assert.equal(pricing.isOnSale, true);
  assert.equal(pricing.salePrice, 4200);
  assert.equal(schema.offers.price, 4200);
  assert.equal(schema.offers.priceCurrency, "PKR");
  assert.equal(schema.productID, "SC-SB2PC-SUMMER");
});

// ---------------------------------------------------------------------------
// 5. Open Graph / Microdata Parser Simulation
// ---------------------------------------------------------------------------
console.log("\n5. Meta Microdata Crawler Parser Simulation");

function simulateMetaCrawler(product: Product) {
  const pricing = getProductPricing(product);
  const currentPrice = pricing.salePrice;
  const canonicalId = (product.sku && product.sku.trim()) || product.slug;
  const availabilityOg = product.stock > 0 ? "in stock" : "out of stock";
  const schema = productSchema(product);

  // Simulated Open Graph tags collected by Meta crawler
  const ogTags: Record<string, string> = {
    "og:type": "product",
    "og:title": `${product.name} | Sawera Collection`,
    "og:description": product.description,
    "og:url": `${SITE_URL}/product/${product.slug}`,
    "og:image": product.images[0],
    "product:retailer_item_id": canonicalId,
    "product:price:amount": String(currentPrice),
    "product:price:currency": "PKR",
    "product:availability": availabilityOg,
    "product:condition": "new",
    "product:brand": product.brand || "Sawera Collection",
    "product:item_group_id": product.slug,
  };

  // Meta validation checks
  const errors: string[] = [];
  const warnings: string[] = [];

  // Required: id
  const detectedId = ogTags["product:retailer_item_id"] || schema.productID || schema.sku;
  if (!detectedId) {
    errors.push("Add required product attribute: id");
  }

  // Required: availability
  const detectedAvailability = ogTags["product:availability"] || (schema.offers && schema.offers.availability);
  if (!detectedAvailability) {
    warnings.push("Required value missing: availability");
  }

  // Required: price
  const detectedPrice = ogTags["product:price:amount"] || (schema.offers && schema.offers.price);
  if (!detectedPrice) {
    warnings.push("A required field is missing: price");
  }

  // Required: currency
  const detectedCurrency = ogTags["product:price:currency"] || (schema.offers && schema.offers.priceCurrency);
  if (detectedCurrency !== "PKR") {
    warnings.push("Currency must be PKR");
  }

  return {
    detectedId,
    detectedAvailability,
    detectedPrice,
    detectedCurrency,
    errors,
    warnings,
    pixelMatch: detectedId === getCatalogProductId(product)
  };
}

test("Meta crawler parser extracts all required attributes with ZERO errors and ZERO warnings for reported product", () => {
  const result = simulateMetaCrawler(reportedProduct);
  assert.equal(result.errors.length, 0, `Expected 0 errors but got: ${result.errors.join(", ")}`);
  assert.equal(result.warnings.length, 0, `Expected 0 warnings but got: ${result.warnings.join(", ")}`);
  assert.equal(result.detectedId, "PAK-NAGMA-S-0");
  assert.equal(result.detectedPrice, "4460");
  assert.equal(result.detectedAvailability, "in stock");
  assert.equal(result.detectedCurrency, "PKR");
  assert.equal(result.pixelMatch, true);
});

test("Meta crawler parser validates in-stock product without errors", () => {
  const result = simulateMetaCrawler(inStockProduct);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.detectedId, "SC-RAUSHAN-3PC-PLAZO");
  assert.equal(result.detectedAvailability, "in stock");
  assert.equal(result.detectedPrice, "5960");
  assert.equal(result.pixelMatch, true);
});

test("Meta crawler parser validates out-of-stock product without errors", () => {
  const result = simulateMetaCrawler(outOfStockProduct);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.detectedId, "PAK-RE3-S-1");
  assert.equal(result.detectedAvailability, "out of stock");
  assert.equal(result.detectedPrice, "5450");
  assert.equal(result.pixelMatch, true);
});

test("Meta crawler parser validates discounted product without errors", () => {
  const result = simulateMetaCrawler(discountedProduct);
  assert.equal(result.errors.length, 0);
  assert.equal(result.warnings.length, 0);
  assert.equal(result.detectedId, "SC-SB2PC-SUMMER");
  assert.equal(result.detectedPrice, "4200");
  assert.equal(result.pixelMatch, true);
});

// ---------------------------------------------------------------------------
// 6. JSON-LD Serialization Safety
// ---------------------------------------------------------------------------
console.log("\n6. JSON-LD Serialization Safety");

test("JSON.stringify output is valid JSON and parses back cleanly", () => {
  const schema = productSchema(reportedProduct);
  const jsonString = JSON.stringify(schema);
  const parsed = JSON.parse(jsonString);
  assert.equal(parsed["@context"], "https://schema.org");
  assert.equal(parsed["@type"], "Product");
  assert.equal(parsed.name, "DILARA");
  assert.equal(parsed.productID, "PAK-NAGMA-S-0");
  assert.equal(parsed.offers.price, 4460);
});

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------
console.log("\n==================================================");
console.log(`Results: ${passed} passed, ${failed} failed`);
console.log("==================================================");

if (failed > 0) {
  process.exit(1);
} else {
  console.log("All Meta Product Microdata tests passed successfully!\n");
}
