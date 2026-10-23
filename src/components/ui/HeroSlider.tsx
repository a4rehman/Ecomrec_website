"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Star } from "lucide-react";
import { motion, AnimatePresence, type Variants } from "framer-motion";
import { useState, useEffect, useCallback, useRef } from "react";
import type { Product } from "@/data/products";
import { isValidImageUrl } from "@/lib/utils";
import { optimizeCdnUrl, buildResponsiveSrcSet } from "@/lib/image-optimization";

interface HeroSliderProps {
  slides?: BannerSlide[];
  products?: Product[];
}

export interface BannerSlide {
  id: string;
  tagline: string;
  title: string;
  description: string;
  ctaText: string;
  href: string;
  image: string;
  desktopImage?: string;
  mobileImage?: string;
  ratingText: string;
  objectPosition?: string;
  mobileObjectPosition?: string;
}

export const HERO_BANNER_SLIDES: BannerSlide[] = [
  {
    id: "slide-lavender-pret",
    tagline: "PREMIUM EMBROIDERY",
    title: "Elegance in Every Stitch",
    description: "Designed with intricate embroidery and luxurious fabrics, these ready-to-wear ensembles bring timeless sophistication to every occasion.",
    ctaText: "DISCOVER LUXURY PRET",
    href: "/shop?category=Luxury%20Lawn",
    image: "/home_page_images/hero_banner_1_lavender.webp",
    desktopImage: "/home_page_images/hero_banner_1_lavender.webp",
    mobileImage: "/home_page_images/hero_banner_1_lavender_mobile.webp",
    ratingText: "Handcrafted Luxury & Premium Fabrics",
    objectPosition: "center 22%",
    mobileObjectPosition: "center top",
  },
  {
    id: "slide-crimson-lawn",
    tagline: "STITCH DIFFERENT.",
    title: "Pure Cotton. Every Metre.",
    description: "Fresh prints, pure breathable cotton & handcrafted resham embroidery — your next favourite outfit is one stitch away.",
    ctaText: "DISCOVER PRINTED LAWN",
    href: "/shop?category=Printed%20Lawn",
    image: "/home_page_images/hero_banner_2_crimson.webp",
    desktopImage: "/home_page_images/hero_banner_2_crimson.webp",
    mobileImage: "/home_page_images/hero_banner_2_crimson_mobile.webp",
    ratingText: "Pure Breathable Lawn & Resham Embroidery",
    objectPosition: "center 20%",
    mobileObjectPosition: "center top",
  },
  {
    id: "slide-teal-grace",
    tagline: "HANDCRAFTED, OCCASION-READY.",
    title: "Grace in Every Detail",
    description: "Intricate embroidery, rich pastel fabric — everything you need for effortless elegance and every occasion that matters.",
    ctaText: "FIND YOUR SIGNATURE PIECE",
    href: "/shop?category=Pret%20Wear",
    image: "/home_page_images/hero_banner_3_teal.webp",
    desktopImage: "/home_page_images/hero_banner_3_teal.webp",
    mobileImage: "/home_page_images/hero_banner_3_teal_mobile.webp",
    ratingText: "Artisan Stitched & Ready to Wear",
    objectPosition: "center 25%",
    mobileObjectPosition: "center top",
  },
  {
    id: "slide-royal-black",
    tagline: "OPULENT FESTIVE WEAR",
    title: "Own the Look. Own the Room.",
    description: "Flared silhouettes, heritage antique zardozi resham work, and midnight accents tailored for unforgettable celebrations.",
    ctaText: "DISCOVER FESTIVE FORMALS",
    href: "/shop?category=Festive%20Chiffon",
    image: "/home_page_images/hero_banner_4_royal_black.webp",
    desktopImage: "/home_page_images/hero_banner_4_royal_black.webp",
    mobileImage: "/home_page_images/hero_banner_4_royal_black_mobile.webp",
    ratingText: "Heritage Zari & Antique Zardozi Work",
    objectPosition: "center 22%",
    mobileObjectPosition: "center top",
  },
  {
    id: "slide-blush-summer",
    tagline: "SUMMER LAWN '26",
    title: "Breezy Florals & Pure Silk",
    description: "Pastel blush tones, delicate blooming botanical motifs, and lightweight flowy silk dupattas crafted for sunny days.",
    ctaText: "EXPLORE SUMMER EDIT",
    href: "/shop?category=Printed%20Lawn",
    image: "/home_page_images/hero_banner_5_blush.webp",
    desktopImage: "/home_page_images/hero_banner_5_blush.webp",
    mobileImage: "/home_page_images/hero_banner_5_blush_mobile.webp",
    ratingText: "Summer Lawn & Pure Silk Dupattas",
    objectPosition: "center 20%",
    mobileObjectPosition: "center top",
  },
];

const SLIDE_DURATION = 6500;

const textContainerVariants: Variants = {
  hidden: {},
  show: {
    transition: { staggerChildren: 0.08, delayChildren: 0.12 },
  },
  exit: {
    transition: { staggerChildren: 0.04, staggerDirection: -1 },
  },
};

const textChildVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
  },
  exit: {
    opacity: 0,
    y: -10,
    transition: { duration: 0.2, ease: "easeIn" },
  },
};

export function HeroSlider({ slides: customSlides, products }: HeroSliderProps) {
  const slides = (customSlides && customSlides.length > 0)
    ? customSlides
    : (products && products.length > 0)
      ? products.slice(0, 6).map((p) => {
          const img = p.images.find(isValidImageUrl) || p.images[0] || "/images/hero_lawn.png";
          return {
            id: `slide-${p.id}`,
            tagline: p.category?.toUpperCase() || "PREMIUM EMBROIDERY",
            title: p.name,
            description: p.fabric ? `${p.fabric} with signature embroidery and handcrafted details.` : p.description?.slice(0, 140) || "",
            ctaText: "SHOP NOW",
            href: `/product/${p.slug}`,
            image: img,
            desktopImage: img,
            mobileImage: img,
            ratingText: "Handcrafted Luxury & Premium Fabrics",
            objectPosition: "center 22%",
            mobileObjectPosition: "center top",
          };
        })
      : HERO_BANNER_SLIDES;
  const [current, setCurrent] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const goTo = useCallback((index: number) => {
    setCurrent(index);
  }, []);

  const next = useCallback(() => {
    setCurrent((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const prev = useCallback(() => {
    setCurrent((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = setInterval(next, SLIDE_DURATION);
    return () => clearInterval(timer);
  }, [next, isPaused, slides.length]);

  // Touch swipe support for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diffX = touchStartX.current - e.changedTouches[0].clientX;
    if (diffX > 50) {
      next();
    } else if (diffX < -50) {
      prev();
    }
    touchStartX.current = null;
  };

  const slide = slides[current];
  if (!slide) return null;

  return (
    <section
      className="relative w-full overflow-hidden select-none bg-neutral-900"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-roledescription="carousel"
      aria-label="Featured collection slider"
    >
      {/* Responsive Container height: well-proportioned on mobile, true full-screen below sticky header on desktop */}
      <div className="relative w-full h-[66svh] min-h-[480px] max-h-[660px] md:h-[calc(100vh-6rem)] md:min-h-[640px] md:max-h-none">
        {/* Full-width Background Image Layer with pure fade transition (no zoom/crop artifacts) */}
        <AnimatePresence initial={false} mode="sync">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: [0.25, 1, 0.5, 1] }}
            className="absolute inset-0 z-0"
          >
            <picture className="absolute inset-0 block w-full h-full">
              {(slide.mobileImage || slide.image) && (
                <source
                  media="(max-width: 767px)"
                  srcSet={buildResponsiveSrcSet(slide.mobileImage || slide.image, [480, 640, 750, 828])}
                  sizes="100vw"
                />
              )}
              <source
                media="(min-width: 768px)"
                srcSet={buildResponsiveSrcSet(slide.desktopImage || slide.image, [1024, 1366, 1600, 1920])}
                sizes="100vw"
              />
              <img
                src={optimizeCdnUrl(slide.desktopImage || slide.image, 1920)}
                alt={`${slide.title} - Sawera Collection`}
                style={{
                  objectPosition: slide.objectPosition || "center 22%",
                }}
                className="w-full h-full object-cover"
                loading={current === 0 ? "eager" : "lazy"}
                fetchPriority={current === 0 ? "high" : "auto"}
                decoding={current === 0 ? "sync" : "async"}
                onError={(e) => {
                  const target = e.currentTarget;
                  const parent = target.parentElement;
                  if (parent && parent.tagName.toLowerCase() === "picture") {
                    parent.querySelectorAll("source").forEach((s) => s.remove());
                  }
                  if (!target.src.endsWith("/home_page_images/hero_banner_1_lavender.webp")) {
                    target.src = "/home_page_images/hero_banner_1_lavender.webp";
                  }
                }}
              />
            </picture>
          </motion.div>
        </AnimatePresence>

        {/* Content Overlay with Localized Text Readability - Model and Suit Remain 100% Vibrant & Un-tinted */}
        <div className="relative z-20 flex h-full items-end md:items-center pb-16 md:pb-0">
          <div className="container-lux w-full">
            <div className="max-w-xl text-white">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${slide.id}-content`}
                  variants={textContainerVariants}
                  initial="hidden"
                  animate="show"
                  exit="exit"
                  className="space-y-3 sm:space-y-4 md:space-y-5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]"
                >
                  {/* Category Tagline */}
                  <motion.div variants={textChildVariants} className="flex items-center gap-2">
                    <span className="h-[2px] w-6 bg-accent" />
                    <span className="text-[10px] sm:text-[11px] md:text-xs font-semibold uppercase tracking-[0.25em] text-white/95">
                      {slide.tagline}
                    </span>
                  </motion.div>

                  {/* Main Bold Headline */}
                  <motion.h1
                    variants={textChildVariants}
                    className="font-serif text-2xl font-bold leading-[1.12] tracking-tight sm:text-4xl md:text-5xl lg:text-6xl text-white"
                  >
                    {slide.title}
                  </motion.h1>

                  {/* 2-line Description */}
                  <motion.p
                    variants={textChildVariants}
                    className="max-w-md text-xs leading-relaxed text-white/90 sm:text-sm sm:leading-6 md:text-base md:leading-7"
                  >
                    {slide.description}
                  </motion.p>

                  {/* CTA Button */}
                  <motion.div variants={textChildVariants} className="pt-1.5 sm:pt-2">
                    <motion.div
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.97 }}
                      transition={{ type: "spring", stiffness: 400, damping: 20 }}
                      className="inline-block"
                    >
                      <Link
                        href={slide.href}
                        className="group inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-xs font-semibold uppercase tracking-wider text-white shadow-lg backdrop-blur-md transition-all duration-300 hover:border-white hover:bg-white hover:text-black sm:px-7 sm:py-3.5 sm:text-sm"
                      >
                        <span>{slide.ctaText}</span>
                        <ArrowRight
                          size={15}
                          className="transition-transform duration-300 group-hover:translate-x-1"
                        />
                      </Link>
                    </motion.div>
                  </motion.div>

                  {/* Star Rating Badge */}
                  <motion.div
                    variants={textChildVariants}
                    className="flex items-center gap-2 pt-0.5 text-[10px] text-white/80 sm:text-xs"
                  >
                    <div className="flex text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} size={12} fill="currentColor" stroke="none" />
                      ))}
                    </div>
                    <span>{slide.ratingText}</span>
                  </motion.div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Left & Right Chevrons (Desktop) */}
        <motion.button
          onClick={prev}
          whileHover={{ scale: 1.08, backgroundColor: "rgba(255, 255, 255, 0.95)", color: "#000" }}
          whileTap={{ scale: 0.94 }}
          className="focus-ring absolute left-3 top-1/2 z-30 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/40 p-3 text-white backdrop-blur-md transition-all duration-300 sm:flex md:left-6"
          aria-label="Previous slide"
        >
          <ChevronLeft size={22} />
        </motion.button>

        <motion.button
          onClick={next}
          whileHover={{ scale: 1.08, backgroundColor: "rgba(255, 255, 255, 0.95)", color: "#000" }}
          whileTap={{ scale: 0.94 }}
          className="focus-ring absolute right-3 top-1/2 z-30 hidden -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/40 p-3 text-white backdrop-blur-md transition-all duration-300 sm:flex md:right-6"
          aria-label="Next slide"
        >
          <ChevronRight size={22} />
        </motion.button>

        {/* Horizontal Segment Progress Bars at Bottom Center */}
        <div className="absolute bottom-5 md:bottom-6 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 md:gap-3">
          {slides.map((s, i) => (
            <button
              key={s.id}
              onClick={() => goTo(i)}
              className="group relative h-1 cursor-pointer overflow-hidden rounded-full transition-all duration-300 hover:h-1.5"
              style={{ width: i === current ? 44 : 26 }}
              aria-label={`Go to slide ${i + 1}`}
              aria-current={i === current ? "true" : undefined}
            >
              {/* Inactive Track */}
              <span className="absolute inset-0 rounded-full bg-white/35 transition-colors group-hover:bg-white/50" />
              {/* Active Animated Progress Bar */}
              {i === current && (
                <motion.span
                  className="absolute inset-0 origin-left rounded-full bg-white shadow-sm"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: SLIDE_DURATION / 1000, ease: "linear" }}
                  key={`progress-${current}-${isPaused ? 'paused' : 'running'}`}
                />
              )}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
