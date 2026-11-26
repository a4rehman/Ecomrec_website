import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Product } from "@/data/products";
import { ProductDetailClient } from "@/components/commerce/product-detail-client";
import { breadcrumbSchema, productFaqSchema, productSchema, SITE_URL } from "@/lib/seo";
import { findProduct } from "@/lib/product-service";
import { getProductPricing } from "@/lib/pricing";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

async function getProductBySlug(slug: string): Promise<Product | null> {
  return findProduct(slug);
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found", robots: { index: false, follow: false } };

  const rawImage = product.images[0] || "/images/hero_lawn.png";
  const image = rawImage.startsWith("http") ? rawImage : `${SITE_URL}${rawImage}`;
  const description = `${product.name} by ${product.brand} - ${product.description.slice(0, 150)}. Available in ${product.colors.join(", ")}. ${product.fabric}. Free delivery across Pakistan.`;
  const pricing = getProductPricing(product);
  const currentPrice = pricing.salePrice;
  const canonicalId = (product.sku && product.sku.trim()) || product.slug;
  const availabilityOg = product.stock > 0 ? "in stock" : "out of stock";

  return {
    title: product.name,
    description,
    keywords: [product.name, product.category, product.brand, product.fabric, "pakistani women's suits", "buy online pakistan"],
    alternates: { canonical: `${SITE_URL}/product/${product.slug}` },
    openGraph: {
      title: `${product.name} | Sawera Collection`,
      description,
      url: `${SITE_URL}/product/${product.slug}`,
      type: "website",
      siteName: "Sawera Collection",
      images: [{ url: image, width: 1200, height: 1600, alt: product.name }]
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | Sawera Collection`,
      description,
      images: [image]
    },
    other: {
      "product:retailer_item_id": canonicalId,
      "product:price:amount": String(currentPrice),
      "product:price:currency": "PKR",
      "product:availability": availabilityOg,
      "product:condition": "new",
      "product:brand": product.brand || "Sawera Collection",
      "product:item_group_id": product.slug,
      "og:price:amount": String(currentPrice),
      "og:price:currency": "PKR",
      "og:availability": availabilityOg,
    }
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const pricing = getProductPricing(product);
  const currentPrice = pricing.salePrice;
  const canonicalId = (product.sku && product.sku.trim()) || product.slug;
  const availabilityOg = product.stock > 0 ? "in stock" : "out of stock";

  const supplementalJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      productFaqSchema(product),
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
        { name: product.category, path: `/shop?category=${encodeURIComponent(product.category)}` },
        { name: product.name, path: `/product/${product.slug}` }
      ])
    ]
  };

  return (
    <>
      {/* Explicit Open Graph Product Microdata for Meta Catalog Crawler */}
      <meta property="og:type" content="product" />
      <meta property="product:retailer_item_id" content={canonicalId} />
      <meta property="product:price:amount" content={String(currentPrice)} />
      <meta property="product:price:currency" content="PKR" />
      <meta property="product:availability" content={availabilityOg} />
      <meta property="product:condition" content="new" />
      <meta property="product:brand" content={product.brand || "Sawera Collection"} />
      <meta property="product:item_group_id" content={product.slug} />

      {/* Primary Standalone Schema.org Product Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productSchema(product)) }}
      />

      {/* Supplemental FAQ & Breadcrumb Structured Data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(supplementalJsonLd) }}
      />

      <ProductDetailClient initialProduct={product} slug={slug} />
    </>
  );
}
