export const dynamic = "force-dynamic";
export const revalidate = 0;

import type { Metadata } from "next";
import { getCategoryMeta } from "@/data/seo-content";
import { breadcrumbSchema, collectionSchema, SITE_URL } from "@/lib/seo";
import { ShopContent } from "@/components/commerce/shop-content";
import { listProducts, normalizeCategory } from "@/lib/product-service";
import { getProductPricing } from "@/lib/pricing";
import type { Product } from "@/data/products";

type ShopParams = Promise<{ category?: string }>;

const categoryPath = (category: string) =>
  category && category !== "All" ? `/shop?category=${encodeURIComponent(category)}` : "/shop";

export async function generateMetadata({ searchParams }: { searchParams: ShopParams }): Promise<Metadata> {
  const { category } = await searchParams;
  const decodedCategory = category ? decodeURIComponent(category).trim() : "All";
  const meta = getCategoryMeta(decodedCategory || "All");

  return {
    title: { absolute: meta.title },
    description: meta.description,
    keywords: ["women fashion", "lawn suits", "pakistani dresses", "online shopping", ...(decodedCategory ? [decodedCategory.toLowerCase()] : [])],
    alternates: { canonical: `${SITE_URL}${categoryPath(decodedCategory || "All")}` },
    openGraph: {
      title: meta.title,
      description: meta.description,
      url: `${SITE_URL}${categoryPath(decodedCategory || "All")}`,
      type: "website",
      siteName: "Sawera Collection",
      images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Sawera Collection" }]
    },
    twitter: {
      card: "summary_large_image",
      title: meta.title,
      description: meta.description,
      images: ["/og-image.jpg"]
    }
  };
}

export default async function ShopPage({ searchParams }: { searchParams: ShopParams }) {
  const { category } = await searchParams;
  const decodedCategory = category ? decodeURIComponent(category).trim() : "All";
  const activeCategory = decodedCategory || "All";
  const meta = getCategoryMeta(activeCategory);

  let products: Product[] = [];
  let dbError = false;

  const matchesCategory = (p: Product, normCat: string) => {
    if (normCat === "all") return true;
    if (normCat === "trending") return p.rating >= 4.8 || p.badge === "Bestseller";
    if (normCat === "sale") {
      return (
        getProductPricing(p).isOnSale ||
        p.badge?.toLowerCase() === "sale" ||
        (Array.isArray(p.tags) && p.tags.some((t) => t.toLowerCase() === "sale")) ||
        normalizeCategory(p.category) === "sale"
      );
    }
    return normalizeCategory(p.category) === normCat;
  };

  try {
    products = await listProducts();

    // Server-side diagnostic log (Requirement 5)
    const normActive = normalizeCategory(activeCategory);
    const categoryMatches = products.filter((p) => matchesCategory(p, normActive)).length;

    console.info(
      `[shop] requestedCategory=${activeCategory} loadedProducts=${products.length} visibleProducts=${products.length} categoryMatches=${categoryMatches}`
    );
  } catch (error) {
    dbError = true;
    console.error("[shop] Database query error loading public catalog:", error instanceof Error ? error.message : String(error));
  }

  if (dbError) {
    return (
      <div className="container-lux py-20 text-center">
        <div className="premium-surface mx-auto max-w-lg p-8 sm:p-12 border border-line rounded-lg">
          <h1 className="font-serif text-2xl sm:text-3xl mb-3 text-foreground">
            Unable to load the collection right now.
          </h1>
          <p className="text-sm text-muted mb-6">
            We are experiencing a temporary connection issue. Please try again.
          </p>
          <a
            href={categoryPath(activeCategory)}
            className="inline-flex items-center justify-center h-11 px-8 rounded-full bg-foreground text-background hover:bg-foreground/90 font-medium text-xs tracking-wider uppercase transition-colors"
          >
            Retry
          </a>
        </div>
      </div>
    );
  }

  const normCat = normalizeCategory(activeCategory);
  const count = products.filter((p) => matchesCategory(p, normCat)).length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      collectionSchema(meta.title, meta.description, categoryPath(activeCategory), count),
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Shop", path: "/shop" },
        ...(activeCategory !== "All" ? [{ name: activeCategory, path: categoryPath(activeCategory) }] : [])
      ])
    ]
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ShopContent initialProducts={products} initialCategory={activeCategory} />
    </>
  );
}

