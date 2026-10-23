import { HomeContent } from "@/components/commerce/home-content";
import { getCachedBestSellerProductIds, listProducts } from "@/lib/product-service";
import { getCachedHomepageSlides } from "@/lib/slider-service";
import type { BannerSlide } from "@/components/ui/HeroSlider";
import type { Product } from "@/data/products";

// Serve the already-rendered catalog immediately, then refresh it in the
// background. Product writes and slider updates invalidate the tagged cache.
export const revalidate = 60;

export default async function Home() {
  let products: Product[] = [];
  let heroSlides: BannerSlide[] = [];
  let bestSellerIds: string[] = [];
  try {
    const [fetchedProducts, fetchedSlides, fetchedBestSellerIds] = await Promise.all([
      listProducts(),
      getCachedHomepageSlides(),
      getCachedBestSellerProductIds().catch(() => []),
    ]);
    products = fetchedProducts;
    heroSlides = fetchedSlides;
    bestSellerIds = fetchedBestSellerIds;
  } catch (err) {
    console.error("[home] Database query failed loading home products/slides:", err instanceof Error ? err.message : String(err));
  }

  const firstSlide = heroSlides[0];
  const mobileHero = firstSlide?.mobileImage || firstSlide?.image || "/home_page_images/hero_banner_1_lavender_mobile.webp";
  const desktopHero = firstSlide?.desktopImage || firstSlide?.image || "/home_page_images/hero_banner_1_lavender.webp";

  return (
    <>
      <link rel="preload" as="image" href={mobileHero} media="(max-width: 767px)" fetchPriority="high" />
      <link rel="preload" as="image" href={desktopHero} media="(min-width: 768px)" fetchPriority="high" />
      <HomeContent initialProducts={products} heroSlides={heroSlides} bestSellerIds={bestSellerIds} />
    </>
  );
}
