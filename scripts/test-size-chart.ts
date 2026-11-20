/**
 * Product Size Chart Test Suite — Sawera Collection
 *
 * Validates:
 * 1. Reference measurements for Kurta and Trouser.
 * 2. Dynamic CM / IN unit conversion (1 in = 2.54 cm, 1 decimal place).
 * 3. Exact restoration of original values when switching back to IN.
 * 4. Product-level configuration and resolution rules (unstitched suppression, tag overrides, explicit charts).
 *
 * Run with:
 *   npx tsx scripts/test-size-chart.ts
 */

import assert from "node:assert/strict";
import {
  DEFAULT_KURTA_TROUSER_SIZE_CHART,
  resolveProductSizeChart,
  type Product,
  type ProductSizeChart,
} from "../src/data/products";
import { formatMeasurementValue } from "../src/components/commerce/size-chart-modal";

console.log("==================================================");
console.log("Sawera Collection — Size Chart Test Suite");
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
// 1. Reference Measurements Verification
// ---------------------------------------------------------------------------
console.log("\n1. Reference Measurements Verification");

test("Kurta section exists with 6 standard measurements", () => {
  const kurta = DEFAULT_KURTA_TROUSER_SIZE_CHART.sections.find(
    (s) => s.title.toLowerCase() === "kurta"
  );
  assert.ok(kurta, "Kurta section must exist");
  assert.equal(kurta.measurements.length, 6);
});

test("Kurta measurements match exact specification in inches", () => {
  const kurta = DEFAULT_KURTA_TROUSER_SIZE_CHART.sections.find(
    (s) => s.title.toLowerCase() === "kurta"
  )!;
  const getValues = (label: string) =>
    kurta.measurements.find((m) => m.label.toLowerCase() === label.toLowerCase())?.values;

  const chest = getValues("Chest");
  assert.deepEqual(chest, { S: 19, M: 21, L: 23, XL: 24 });

  const hips = getValues("Hips");
  assert.deepEqual(hips, { S: 21, M: 22, L: 23, XL: 24 });

  const length = getValues("Length");
  assert.deepEqual(length, { S: 45, M: 45, L: 45, XL: 45 });

  const shoulder = getValues("Shoulder");
  assert.deepEqual(shoulder, { S: 13, M: 14, L: 14.5, XL: 15 });

  const sleeve = getValues("Sleeve Length");
  assert.deepEqual(sleeve, { S: 21, M: 21, L: 21, XL: 21 });

  const waist = getValues("Waist");
  assert.deepEqual(waist, { S: 18, M: 20, L: 22, XL: 23 });
});

test("Trouser section exists with Hip and Length measurements", () => {
  const trouser = DEFAULT_KURTA_TROUSER_SIZE_CHART.sections.find(
    (s) => s.title.toLowerCase() === "trouser"
  );
  assert.ok(trouser, "Trouser section must exist");
  assert.equal(trouser.measurements.length, 2);

  const getValues = (label: string) =>
    trouser.measurements.find((m) => m.label.toLowerCase() === label.toLowerCase())?.values;

  const hip = getValues("Hip");
  assert.deepEqual(hip, { S: 52, M: 52, L: 56, XL: 60 });

  const length = getValues("Length");
  assert.deepEqual(length, { S: 38, M: 38, L: 38, XL: 38 });
});

// ---------------------------------------------------------------------------
// 2. CM / IN Conversion Verification
// ---------------------------------------------------------------------------
console.log("\n2. CM / IN Unit Conversion");

test("Inches mode returns original reference values without modification", () => {
  assert.equal(formatMeasurementValue(19, "in"), "19");
  assert.equal(formatMeasurementValue(14.5, "in"), "14.5");
  assert.equal(formatMeasurementValue("45", "in"), "45");
  assert.equal(formatMeasurementValue("18 - 20", "in"), "18 - 20");
});

test("CM conversion uses 1 in = 2.54 cm rounded to 1 decimal place", () => {
  // 19 * 2.54 = 48.26 -> 48.3
  assert.equal(formatMeasurementValue(19, "cm"), "48.3");

  // 21 * 2.54 = 53.34 -> 53.3
  assert.equal(formatMeasurementValue(21, "cm"), "53.3");

  // 23 * 2.54 = 58.42 -> 58.4
  assert.equal(formatMeasurementValue(23, "cm"), "58.4");

  // 24 * 2.54 = 60.96 -> 61
  assert.equal(formatMeasurementValue(24, "cm"), "61");

  // 45 * 2.54 = 114.3 -> 114.3
  assert.equal(formatMeasurementValue(45, "cm"), "114.3");

  // 14.5 * 2.54 = 36.83 -> 36.8
  assert.equal(formatMeasurementValue(14.5, "cm"), "36.8");

  // 52 * 2.54 = 132.08 -> 132.1
  assert.equal(formatMeasurementValue(52, "cm"), "132.1");

  // 56 * 2.54 = 142.24 -> 142.2
  assert.equal(formatMeasurementValue(56, "cm"), "142.2");

  // 60 * 2.54 = 152.4 -> 152.4
  assert.equal(formatMeasurementValue(60, "cm"), "152.4");

  // 38 * 2.54 = 96.52 -> 96.5
  assert.equal(formatMeasurementValue(38, "cm"), "96.5");
});

test("Switching back to IN preserves exact original numbers", () => {
  // Simulating user toggle: IN -> CM -> IN
  const original = 14.5;
  const inCm = formatMeasurementValue(original, "cm");
  assert.equal(inCm, "36.8");

  // Back to IN using the original source data:
  const backToIn = formatMeasurementValue(original, "in");
  assert.equal(backToIn, "14.5");
});

test("Handles range strings in CM mode", () => {
  // 18 * 2.54 = 45.72 -> 45.7; 20 * 2.54 = 50.8 -> 50.8
  assert.equal(formatMeasurementValue("18 - 20", "cm"), "45.7 - 50.8");
});

test("Handles missing or empty values gracefully", () => {
  assert.equal(formatMeasurementValue(undefined, "in"), "-");
  assert.equal(formatMeasurementValue(null as any, "in"), "-");
  assert.equal(formatMeasurementValue("", "cm"), "-");
});

// ---------------------------------------------------------------------------
// 3. Product-Level Configuration & Resolution Logic
// ---------------------------------------------------------------------------
console.log("\n3. Product-Level Configuration & Resolution");

test("Standard stitched 3pc suit resolves default Kurta/Trouser chart", () => {
  const product: Partial<Product> = {
    name: "Nilofer Embroidered 3PC",
    category: "Luxury Lawn",
    fabric: "Lawn",
    sizes: ["S", "M", "L", "XL"],
    tags: ["stitched", "featured"],
  };

  const chart = resolveProductSizeChart(product);
  assert.ok(chart, "Must resolve a size chart");
  assert.equal(chart.sections.length, 2);
  assert.equal(chart.sections[0].title, "Kurta");
  assert.equal(chart.sections[1].title, "Trouser");
});

test("Unstitched product does NOT show fabricated size chart", () => {
  const unstitchedProduct: Partial<Product> = {
    name: "Classic Floral Unstitched 3PC Lawn",
    category: "Printed Lawn",
    fabric: "Lawn",
    sizes: ["S", "M", "L", "XL"],
  };

  const chart = resolveProductSizeChart(unstitchedProduct);
  assert.equal(chart, null, "Unstitched products must return null");
});

test("Product with explicit 'no-size-chart' tag suppresses size chart", () => {
  const product: Partial<Product> = {
    name: "Embroidered Velvet Shawl",
    category: "Winter Festive",
    sizes: ["S", "M", "L", "XL"],
    tags: ["no-size-chart"],
  };

  const chart = resolveProductSizeChart(product);
  assert.equal(chart, null, "Explicit no-size-chart tag must suppress chart");
});

test("Product with no standard sizes (accessories/standard only) returns null", () => {
  const product: Partial<Product> = {
    name: "Handcrafted Silk Dupatta",
    category: "Everyday Essentials",
    sizes: ["Standard"],
  };

  const chart = resolveProductSizeChart(product);
  assert.equal(chart, null, "Products with only 'Standard' size must return null");
});

test("Custom embedded JSON size chart in tags takes precedence", () => {
  const customChart: ProductSizeChart = {
    sizes: ["S", "M", "L"],
    sections: [
      {
        title: "Kaftan",
        measurements: [
          { label: "Bust", values: { S: 38, M: 40, L: 42 } },
          { label: "Length", values: { S: 52, M: 52, L: 52 } },
        ],
      },
    ],
  };

  const product: Partial<Product> = {
    name: "Custom Kaftan Edit",
    category: "Festive Chiffon",
    sizes: ["S", "M", "L"],
    tags: [`sizechart:${JSON.stringify(customChart)}`],
  };

  const chart = resolveProductSizeChart(product);
  assert.ok(chart, "Must resolve custom chart");
  assert.equal(chart.sections.length, 1);
  assert.equal(chart.sections[0].title, "Kaftan");
  assert.equal(chart.sections[0].measurements[0].values.S, 38);
});

test("Explicit sizeChart override on product object takes absolute priority", () => {
  const explicitChart: ProductSizeChart = {
    sizes: ["M", "L"],
    sections: [
      {
        title: "Maxi Dress",
        measurements: [{ label: "Chest", values: { M: 20, L: 22 } }],
      },
    ],
  };

  const product: Partial<Product> = {
    name: "Maxi Gown",
    category: "Bridal & Couture",
    sizes: ["M", "L"],
    sizeChart: explicitChart,
  };

  const chart = resolveProductSizeChart(product);
  assert.equal(chart, explicitChart);
});

test("Explicit null sizeChart on product disables size chart", () => {
  const product: Partial<Product> = {
    name: "Special Piece",
    category: "Luxury Lawn",
    sizes: ["S", "M", "L", "XL"],
    sizeChart: null,
  };

  const chart = resolveProductSizeChart(product);
  assert.equal(chart, null, "Explicit null must suppress chart");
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
  console.log("All size chart tests passed successfully!\n");
}
