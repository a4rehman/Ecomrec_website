"use client";

import { useMemo, useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SlidersHorizontal } from "lucide-react";
import { ProductCard } from "@/components/commerce/product-card";
import { Button } from "@/components/ui/button";
import { formatPrice, normalizeCategory } from "@/lib/utils";
import { getProductPricing } from "@/lib/pricing";
import { useDispatch, useSelector } from "react-redux";
import { RootState, setPriceTier } from "@/store/store";
import type { Product } from "@/data/products";
import { getCategorySeoContent } from "@/data/seo-content";
import { search as trackSearch } from "@/lib/metaPixel";
import { CollectionSwitcher } from "@/components/layout/collection-switcher";

interface ShopContentProps {
  initialProducts: Product[];
  initialCategory?: string;
}

function ShopContentInner({ initialProducts, initialCategory }: ShopContentProps) {
  const dispatch = useDispatch();
  const searchParams = useSearchParams();
  const rawCatParam = searchParams.get("category");
  const catParam = rawCatParam ? decodeURIComponent(rawCatParam).trim() : (initialCategory || "All");

  const { products: syncedProducts, priceTier } = useSelector((state: RootState) => state.commerce);
  // Server-provided products remain authoritative when available (Requirement 9)
  const products = initialProducts && initialProducts.length > 0 ? initialProducts : syncedProducts;

  const [query, setQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [category, setCategory] = useState<string>(catParam || "All");
  const [brand, setBrand] = useState("All");
  const [max, setMax] = useState(100000);
  const [sort, setSort] = useState("featured");

  // Reset sort to default when category or brand changes
  useEffect(() => {
    setSort("featured");
  }, [category, brand]);

  // Determine price bounds based on active tier
  const minLimit = 1000;
  const maxLimit = priceTier === "simple" ? 5000 : 100000;

  useEffect(() => {
    if (rawCatParam) {
      setCategory(decodeURIComponent(rawCatParam).trim());
    } else if (initialCategory) {
      setCategory(initialCategory);
    }
  }, [rawCatParam, initialCategory]);

  // Adjust price state if it goes out of active range limits
  useEffect(() => {
    if (priceTier === "simple" && max > 5000) {
      setMax(5000);
    } else if (priceTier === "premium" && max < 5000) {
      setMax(100000);
    }
  }, [priceTier, max]);

  // Debounced Meta `Search` event when the visitor types in the search box
  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const timer = setTimeout(() => trackSearch(q), 600);
    return () => clearTimeout(timer);
  }, [query]);

  const filtered = useMemo(() => {
    const normCategory = normalizeCategory(category);
    const normBrand = normalizeCategory(brand);

    const list = products.filter((p) => {
      // 1. Price tier filter
      if (priceTier === "premium" && p.price < 5000) return false;
      if (priceTier === "simple" && p.price >= 5000) return false;

      // 2. Category filter using normalizeCategory
      const matchesCategory =
        normCategory === "all" ||
        (normCategory === "trending" && (p.rating >= 4.8 || p.badge === "Bestseller")) ||
        (normCategory === "sale" && (
          getProductPricing(p).isOnSale ||
          p.badge?.toLowerCase() === "sale" ||
          (Array.isArray(p.tags) && p.tags.some((t) => t.toLowerCase() === "sale")) ||
          normalizeCategory(p.category) === "sale"
        )) ||
        normalizeCategory(p.category) === normCategory;

      if (!matchesCategory) return false;

      // 3. Brand filter
      const matchesBrand =
        normBrand === "all" ||
        normBrand === "sawera collection" ||
        normalizeCategory(p.brand) === normBrand;

      if (!matchesBrand) return false;

      // 4. Price bounds
      if (p.price > max) return false;

      // 5. Search query matching
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const matchesQuery =
          p.name.toLowerCase().includes(q) ||
          (p.fabric && p.fabric.toLowerCase().includes(q)) ||
          (p.description && p.description.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      return true;
    });

    return [...list].sort((a, b) =>
      sort === "price-asc"
        ? a.price - b.price
        : sort === "price-desc"
        ? b.price - a.price
        : b.rating - a.rating
    );
  }, [products, query, category, brand, max, sort, priceTier]);

  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Reset pagination on filter or query change
  useEffect(() => {
    setCurrentPage(1);
  }, [category, brand, max, sort, query, priceTier]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  // Filter available categories dynamically with normalized deduplication
  const availableCategories = useMemo(() => {
    const list = products.filter((p) =>
      priceTier === "premium" ? p.price >= 5000 : priceTier === "simple" ? p.price < 5000 : true
    );
    const categoryMap = new Map<string, string>();
    list.forEach((p) => {
      const cat = p.category?.trim();
      if (cat) {
        const norm = normalizeCategory(cat);
        if (!categoryMap.has(norm)) {
          categoryMap.set(norm, cat);
        }
      }
    });
    return ["Trending", "Sale", ...Array.from(categoryMap.values())];
  }, [products, priceTier]);

  const availableBrands = useMemo(() => {
    return ["Sawera Collection"];
  }, []);

  // Dropdown selected value synchronization (Requirement 4)
  const selectedCategoryValue = useMemo(() => {
    const norm = normalizeCategory(category);
    if (!category || norm === "all") return "All";
    if (norm === "trending") return "Trending";
    if (norm === "sale") return "Sale";
    const found = availableCategories.find((c) => normalizeCategory(c) === norm);
    return found || category;
  }, [category, availableCategories]);

  const handleResetFilters = () => {
    dispatch(setPriceTier("all"));
    setQuery("");
    setCategory("All");
    setBrand("All");
    setMax(100000);
  };

  return (
    <section className="w-full max-w-[1560px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14">
      <div className="mb-8 sm:mb-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <p className="tracked-luxury text-xs text-accent">Shop</p>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl lg:text-6xl">
            {priceTier === "premium" ? "Luxury Atelier" : priceTier === "simple" ? "Everyday Essentials" : "Collections"}
          </h1>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3 flex-1 lg:max-w-2xl lg:justify-end">
          <CollectionSwitcher />
          
          <div className="relative flex items-center justify-center">
            {isSearchOpen || query ? (
              <div className="relative flex items-center animate-in fade-in zoom-in-95 duration-200">
                <Search className="absolute left-4 text-muted pointer-events-none" size={17} />
                <input
                  type="text"
                  autoFocus
                  placeholder="Search products..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="h-11 w-60 sm:w-68 rounded-full border border-line bg-background/95 pl-11 pr-9 text-xs focus:outline-none focus:border-accent shadow-sm transition-all"
                />
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setIsSearchOpen(false);
                  }}
                  className="absolute right-3 text-muted hover:text-foreground text-xs p-1"
                  aria-label="Close search"
                >
                  ✕
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="h-11 w-11 rounded-full border border-line/80 bg-background/95 flex items-center justify-center text-foreground hover:border-accent hover:text-accent shadow-sm transition-all duration-300 shrink-0"
                aria-label="Search products"
                title="Search products"
              >
                <Search size={18} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-6 lg:gap-8 lg:grid-cols-[240px_1fr] xl:grid-cols-[250px_1fr]">
        <aside className="glass h-fit p-5">
          <h2 className="mb-5 flex items-center gap-2 tracked-luxury text-xs"><SlidersHorizontal size={16} /> Filters</h2>
          <label className="mb-4 block text-sm">
            Category
            <select
              className="mt-2 h-11 w-full border border-line bg-background px-3"
              value={selectedCategoryValue}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All</option>
              {availableCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              {selectedCategoryValue !== "All" &&
                !availableCategories.some((c) => normalizeCategory(c) === normalizeCategory(selectedCategoryValue)) && (
                  <option value={selectedCategoryValue}>{selectedCategoryValue}</option>
                )}
            </select>
          </label>
          <label className="mb-4 block text-sm">
            Brand
            <select
              className="mt-2 h-11 w-full border border-line bg-background px-3"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            >
              <option value="All">All</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="mb-4 block text-sm">
            Max price: {formatPrice(max)}
            <input
              type="range"
              min={minLimit}
              max={maxLimit}
              step={priceTier === "simple" ? 200 : 1000}
              value={max}
              onChange={(e) => setMax(Number(e.target.value))}
              className="mt-3 w-full accent-[var(--accent)]"
            />
          </label>
          <Button variant="outline" className="w-full" onClick={handleResetFilters}>
            Reset
          </Button>
        </aside>
        <div>
          <div className="mb-6 flex items-center justify-between border-b border-line pb-4">
            <p className="text-sm text-muted">{filtered.length} products</p>
            <select
              className="h-11 border border-line bg-background px-3"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price low to high</option>
              <option value="price-desc">Price high to low</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 2xl:gap-6">
            {paginatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
          {filtered.length === 0 && (
            <div className="premium-surface mt-6 p-8 text-center border border-line rounded-lg">
              <h2 className="font-serif text-3xl">No pieces found</h2>
              <p className="mt-2 text-muted">Try clearing a filter or searching for another style.</p>
              <Button variant="outline" className="mt-5" onClick={handleResetFilters}>
                Clear filters
              </Button>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-12 flex flex-wrap justify-center items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                className="h-11 px-4 border border-line text-xs font-medium uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed hover:bg-foreground hover:text-background transition-colors"
              >
                Prev
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => setCurrentPage(n)}
                  className={`h-11 w-11 border text-xs font-medium transition-colors ${
                    currentPage === n
                      ? "bg-foreground text-background border-foreground"
                      : "border-line text-foreground hover:bg-foreground/10"
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                className="h-11 px-4 border border-line text-xs font-medium uppercase tracking-wider disabled:opacity-40 disabled:cursor-not-allowed hover:bg-foreground hover:text-background transition-colors"
              >
                Next
              </button>
            </div>
          )}

          {(() => {
            const seoContent = getCategorySeoContent(category);
            if (!seoContent) return null;
            return (
              <div className="mt-16 border-t border-line pt-10">
                <h2 className="font-serif text-3xl mb-4">{seoContent.heading}</h2>
                {seoContent.paragraphs.map((para, idx) => (
                  <p key={idx} className="mb-4 leading-7 text-muted max-w-3xl">
                    {para}
                  </p>
                ))}
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
}

export function ShopContent({ initialProducts, initialCategory }: ShopContentProps) {
  return (
    <Suspense fallback={<div className="container-lux py-24 text-center">Loading collections...</div>}>
      <ShopContentInner initialProducts={initialProducts} initialCategory={initialCategory} />
    </Suspense>
  );
}

