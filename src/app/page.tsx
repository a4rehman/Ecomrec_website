import { HomeContent } from "@/components/commerce/home-content";
import { listProducts } from "@/lib/product-service";
import { getCachedHomepageSlides } from "@/lib/slider-service";
import type { BannerSlide } from "@/components/ui/HeroSlider";
import type { Product } from "@/data/products";

// Serve the already-rendered catalog immediately, then refresh it in the
// background. Product writes and slider updates invalidate the tagged cache.
export const revalidate = 60;

export default async function Home() {
  let products: Product[] = [];
  let heroSlides: BannerSlide[] = [];
  try {
    const [fetchedProducts, fetchedSlides] = await Promise.all([
      listProducts(),
      getCachedHomepageSlides(),
    ]);
    products = fetchedProducts;
    heroSlides = fetchedSlides;
  } catch (err) {
    console.error("[home] Database query failed loading home products/slides:", err instanceof Error ? err.message : String(err));
  }

  return <HomeContent initialProducts={products} heroSlides={heroSlides} />;
}

