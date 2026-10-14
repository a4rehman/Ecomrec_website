"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { 
  Plus, Trash2, ArrowUp, ArrowDown, 
  Eye, Sparkles, AlertCircle, Layers, 
  CheckCircle, ChevronDown, ChevronUp, Upload, Smartphone, 
  Monitor, Image as ImageIcon, X, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/data/products";
import type { HomeSliderItem } from "@/lib/slider-service";
import { isValidImageUrl } from "@/lib/utils";
import { validateImageFile, uploadSliderImage } from "@/lib/image-upload-client";

interface HomeSliderManagerProps {
  products: Product[];
  onToast: (msg: string) => void;
}

const HERO_IMAGE_PRESETS = [
  {
    name: "Lavender",
    desktop: "/home_page_images/hero_banner_1_lavender.jpg",
    mobile: "/home_page_images/hero_banner_1_lavender_mobile.jpg",
  },
  {
    name: "Crimson",
    desktop: "/home_page_images/hero_banner_2_crimson.jpg",
    mobile: "/home_page_images/hero_banner_2_crimson_mobile.jpg",
  },
  {
    name: "Teal",
    desktop: "/home_page_images/hero_banner_3_teal.jpg",
    mobile: "/home_page_images/hero_banner_3_teal_mobile.jpg",
  },
  {
    name: "Royal Black",
    desktop: "/home_page_images/hero_banner_4_royal_black.jpg",
    mobile: "/home_page_images/hero_banner_4_royal_black_mobile.jpg",
  },
  {
    name: "Blush",
    desktop: "/home_page_images/hero_banner_5_blush.jpg",
    mobile: "/home_page_images/hero_banner_5_blush_mobile.jpg",
  },
];

export function HomeSliderManager({ products, onToast }: HomeSliderManagerProps) {
  const [sliders, setSliders] = useState<HomeSliderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [searchProductQuery, setSearchProductQuery] = useState("");
  const [showAddSelector, setShowAddSelector] = useState(false);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  
  // Interactive Live Preview State
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [previewSlideIdx, setPreviewSlideIdx] = useState(0);

  // Upload progress per slide
  const [uploadingState, setUploadingState] = useState<{
    index: number;
    target: "desktop" | "mobile";
  } | null>(null);

  const fetchSliders = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/home-sliders", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || "Failed to load home sliders");
      setSliders(data.sliders || []);
    } catch (err) {
      console.error("Error loading sliders:", err);
      setError(err instanceof Error ? err.message : "Failed to load home sliders");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSliders();
  }, []);

  const handleAddProduct = (product: Product) => {
    const defaultImage = product.images.find(isValidImageUrl) || product.images[0] || "/home_page_images/hero_banner_1_lavender.jpg";
    const newItem: HomeSliderItem = {
      id: `temp-${Date.now()}`,
      productId: product.id,
      selectedImage: defaultImage,
      mobileImage: null,
      ctaUrl: `/product/${product.slug}`,
      sliderOrder: sliders.length + 1,
      tagline: product.category?.toUpperCase() || "PREMIUM EMBROIDERY",
      title: product.name,
      description: product.fabric ? `${product.fabric} with signature embroidery and handcrafted details.` : (product.description?.slice(0, 140) || ""),
      ctaText: "SHOP NOW",
      ratingText: "Handcrafted Luxury & Premium Fabrics",
      objectPosition: "center 22%",
      isActive: true,
      product: {
        id: product.id,
        slug: product.slug,
        name: product.name,
        category: product.category,
        brand: product.brand,
        price: product.price,
        images: product.images,
        fabric: product.fabric,
        description: product.description,
        status: product.status,
        isActive: product.isActive,
      },
    };

    setSliders([...sliders, newItem]);
    setShowAddSelector(false);
    setExpandedIndex(sliders.length);
    onToast(`Added "${product.name}" to Home Slider! Configure images and click 'Save Changes'.`);
  };

  const handleAddCustomBanner = () => {
    const newItem: HomeSliderItem = {
      id: `temp-${Date.now()}`,
      productId: "custom",
      selectedImage: "/home_page_images/hero_banner_1_lavender.jpg",
      mobileImage: "/home_page_images/hero_banner_1_lavender_mobile.jpg",
      ctaUrl: "/shop",
      sliderOrder: sliders.length + 1,
      tagline: "NEW SEASON 2026",
      title: "LUXURY LAWN COLLECTION",
      description: "Artisan embroidery, pure Swiss voile, and timeless heritage silhouettes.",
      ctaText: "EXPLORE NOW",
      ratingText: "Handcrafted Luxury & Premium Fabrics",
      objectPosition: "center 22%",
      isActive: true,
    };

    setSliders([...sliders, newItem]);
    setExpandedIndex(sliders.length);
    onToast("Created custom promotional slide! Set desktop & mobile images, then save.");
  };

  const handleRemove = (index: number) => {
    const next = [...sliders];
    next.splice(index, 1);
    const reindexed = next.map((item, idx) => ({ ...item, sliderOrder: idx + 1 }));
    setSliders(reindexed);
    if (expandedIndex === index) setExpandedIndex(null);
    onToast("Slide removed from list. Click 'Save Changes' to apply.");
  };

  const handleToggleActive = (index: number) => {
    const next = [...sliders];
    next[index] = { ...next[index], isActive: !next[index].isActive };
    setSliders(next);
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    if (direction === "up" && index === 0) return;
    if (direction === "down" && index === sliders.length - 1) return;

    const targetIndex = direction === "up" ? index - 1 : index + 1;
    const next = [...sliders];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);

    const reindexed = next.map((item, idx) => ({ ...item, sliderOrder: idx + 1 }));
    setSliders(reindexed);
    setExpandedIndex(targetIndex);
  };

  const handleFieldChange = (index: number, field: keyof HomeSliderItem, value: any) => {
    setSliders((prev) => {
      const next = [...prev];
      if (!next[index]) return prev;
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleImageFileUpload = async (
    index: number,
    target: "desktop" | "mobile",
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    e.target.value = "";

    const validation = await validateImageFile(file);
    if (!validation.valid) {
      alert(validation.error || "Invalid image file");
      return;
    }

    setUploadingState({ index, target });
    try {
      const uploadedUrl = await uploadSliderImage(file);
      setSliders((prev) => {
        const next = [...prev];
        if (!next[index]) return prev;
        if (target === "desktop") {
          next[index] = { ...next[index], selectedImage: uploadedUrl };
        } else {
          next[index] = { ...next[index], mobileImage: uploadedUrl };
        }
        return next;
      });
      onToast(`Uploaded ${target} image successfully!`);
    } catch (err: any) {
      console.error("Upload error:", err);
      alert(`Image upload failed: ${err.message || "Unknown error"}`);
    } finally {
      setUploadingState(null);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError("");
    try {
      const payload = {
        sliders: sliders.map((s, idx) => ({
          id: s.id,
          productId: s.productId,
          selectedImage: s.selectedImage,
          mobileImage: s.mobileImage,
          ctaUrl: s.ctaUrl,
          sliderOrder: idx + 1,
          isActive: s.isActive,
          tagline: s.tagline,
          title: s.title,
          description: s.description,
          ctaText: s.ctaText,
          ratingText: s.ratingText,
          objectPosition: s.objectPosition,
        })),
      };

      const res = await fetch("/api/admin/home-sliders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || "Failed to save home sliders");

      setSliders(data.sliders || []);
      onToast("Homepage Hero Slider updated and published live!");
    } catch (err) {
      console.error("Error saving sliders:", err);
      setError(err instanceof Error ? err.message : "Failed to save home sliders");
    } finally {
      setSaving(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!searchProductQuery.trim()) return true;
    const query = searchProductQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(query) ||
      p.category.toLowerCase().includes(query) ||
      p.slug.toLowerCase().includes(query)
    );
  });

  const activeSliders = sliders.filter((s) => s.isActive);
  const currentPreviewSlide = activeSliders[previewSlideIdx] || activeSliders[0] || sliders[0];

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-line">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-serif text-2xl tracking-wide">Homepage Hero Slider Management</h2>
            <span className="text-xs bg-accent/10 text-accent font-medium px-2 py-0.5 rounded">
              {sliders.length} Slides ({activeSliders.length} Active)
            </span>
          </div>
          <p className="text-xs text-muted mt-1">
            Curate hero slides with dedicated Desktop (1920×650) and Mobile (750×1000) assets, clear overlays, and customizable CTAs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Live Preview Button */}
          <Button
            type="button"
            variant="outline"
            
            onClick={() => {
              setPreviewSlideIdx(0);
              setPreviewOpen(true);
            }}
            disabled={sliders.length === 0}
            className="text-xs flex items-center gap-1.5"
          >
            <Eye size={14} />
            <span>Preview Slider</span>
          </Button>

          {/* Add Product Slide */}
          <Button
            type="button"
            variant="outline"
            
            onClick={() => setShowAddSelector(!showAddSelector)}
            className="text-xs flex items-center gap-1.5"
          >
            <Plus size={14} />
            <span>Add from Product</span>
          </Button>

          {/* Add Custom Banner */}
          <Button
            type="button"
            variant="outline"
            
            onClick={handleAddCustomBanner}
            className="text-xs flex items-center gap-1.5"
          >
            <Sparkles size={14} />
            <span>Add Custom Banner</span>
          </Button>

          {/* Save Button */}
          <Button
            type="button"
            
            disabled={saving || loading}
            onClick={handleSave}
            className="text-xs flex items-center gap-1.5 bg-foreground text-background hover:opacity-90"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </Button>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="p-3 rounded bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <button onClick={() => setError("")} className="text-muted hover:text-foreground">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Interactive Modal: Desktop/Mobile Slide Preview */}
      {previewOpen && currentPreviewSlide && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center p-4">
          <div className="bg-background rounded-lg shadow-2xl border border-line w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-line">
              <div className="flex items-center gap-3">
                <h3 className="font-serif text-lg">Hero Slider Live Simulator</h3>
                <div className="flex items-center bg-neutral-100 dark:bg-neutral-800 p-0.5 rounded border border-line text-xs">
                  <button
                    type="button"
                    onClick={() => setPreviewMode("desktop")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
                      previewMode === "desktop" ? "bg-background text-foreground shadow-sm font-medium" : "text-muted"
                    }`}
                  >
                    <Monitor size={13} />
                    <span>Desktop (1920×650)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode("mobile")}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded transition ${
                      previewMode === "mobile" ? "bg-background text-foreground shadow-sm font-medium" : "text-muted"
                    }`}
                  >
                    <Smartphone size={13} />
                    <span>Mobile (750×1000)</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="p-1 rounded-full text-muted hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body: Simulator Stage */}
            <div className="flex-1 overflow-auto p-6 flex flex-col items-center justify-center bg-neutral-900/40">
              <div
                className={`relative overflow-hidden rounded-md border border-white/20 shadow-2xl transition-all duration-300 bg-black ${
                  previewMode === "desktop"
                    ? "w-full max-w-4xl aspect-[1920/650]"
                    : "w-full max-w-[340px] aspect-[3/4]"
                }`}
              >
                {/* Background art-directed image without dark overlay */}
                <picture className="absolute inset-0 block w-full h-full">
                  {previewMode === "mobile" && currentPreviewSlide.mobileImage && (
                    <source srcSet={currentPreviewSlide.mobileImage} />
                  )}
                  <img
                    src={
                      (previewMode === "mobile" && currentPreviewSlide.mobileImage)
                        ? currentPreviewSlide.mobileImage
                        : (currentPreviewSlide.selectedImage || "/home_page_images/hero_banner_1_lavender.jpg")
                    }
                    alt={currentPreviewSlide.title || "Slide Preview"}
                    className="w-full h-full object-cover select-none"
                    style={{ objectPosition: currentPreviewSlide.objectPosition || "center 22%" }}
                  />
                </picture>

                {/* Localized Luxury Backdrop Text Container (Free of Murky Overlays) */}
                <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-8">
                  <div className="max-w-xl text-center space-y-2 sm:space-y-3 p-4 sm:p-6 text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                    <span className="inline-block text-[9px] sm:text-[11px] uppercase tracking-widest text-amber-300 font-semibold bg-amber-400/20 px-2.5 py-0.5 rounded-full border border-amber-300/30">
                      {currentPreviewSlide.tagline || "EXCLUSIVE"}
                    </span>
                    <h3 className="font-serif text-base sm:text-2xl md:text-3xl font-light text-white uppercase tracking-wider drop-shadow-sm line-clamp-2">
                      {currentPreviewSlide.title || "Collection Headline"}
                    </h3>
                    <p className="text-[10px] sm:text-xs text-white/90 line-clamp-2 font-light max-w-md mx-auto">
                      {currentPreviewSlide.description || "Handcrafted luxury and signature embroidered ensembles."}
                    </p>
                    <div className="pt-1">
                      <span className="inline-block bg-white text-black px-4 py-1.5 rounded text-[10px] sm:text-xs font-semibold tracking-wider uppercase">
                        {currentPreviewSlide.ctaText || "SHOP NOW"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Simulated mobile fallback note if applicable */}
                {previewMode === "mobile" && !currentPreviewSlide.mobileImage && (
                  <div className="absolute bottom-2 left-2 bg-black/70 text-amber-300 text-[10px] px-2 py-0.5 rounded border border-amber-400/30">
                    Adapting desktop image (no mobile asset uploaded)
                  </div>
                )}
              </div>

              {/* Slide Navigator in Preview */}
              {activeSliders.length > 1 && (
                <div className="flex items-center gap-2 mt-4">
                  {activeSliders.map((_, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => setPreviewSlideIdx(sIdx)}
                      className={`h-2 rounded-full transition-all ${
                        previewSlideIdx === sIdx ? "w-6 bg-accent" : "w-2 bg-white/40 hover:bg-white/70"
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-line flex items-center justify-between text-xs text-muted">
              <span>Previewing Slide {previewSlideIdx + 1} of {activeSliders.length || 1}: <strong>{currentPreviewSlide.title}</strong></span>
              <Button  variant="outline" onClick={() => setPreviewOpen(false)} className="text-xs">
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Product Selection Drawer */}
      {showAddSelector && (
        <div className="p-4 rounded-lg border border-accent/40 bg-accent/5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-accent">
              Select Product to Add to Homepage Slider
            </h3>
            <button onClick={() => setShowAddSelector(false)} className="text-muted hover:text-foreground">
              <X size={16} />
            </button>
          </div>
          <Input
            placeholder="Search products by title, category, or slug..."
            value={searchProductQuery}
            onChange={(e) => setSearchProductQuery(e.target.value)}
            className="text-xs bg-background h-8"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-60 overflow-y-auto pt-1">
            {filteredProducts.slice(0, 18).map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() => handleAddProduct(prod)}
                className="flex items-center gap-2.5 p-2 rounded border border-line bg-background hover:border-accent hover:bg-accent/10 text-left transition group"
              >
                <div className="relative w-10 h-12 rounded overflow-hidden shrink-0 bg-neutral-100">
                  {prod.images[0] && (
                    <Image src={prod.images[0]} alt={prod.name} fill className="object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium truncate group-hover:text-accent">{prod.name}</p>
                  <p className="text-[10px] text-muted truncate">{prod.category} · {formatPrice(prod.price)}</p>
                </div>
                <Plus size={14} className="text-muted group-hover:text-accent shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main Sliders List */}
      {loading ? (
        <div className="p-12 text-center text-xs text-muted flex items-center justify-center gap-2">
          <Loader2 size={16} className="animate-spin" />
          <span>Loading homepage slides...</span>
        </div>
      ) : sliders.length === 0 ? (
        <div className="p-12 text-center rounded-lg border border-dashed border-line space-y-3">
          <Layers size={32} className="mx-auto text-muted/60" />
          <p className="text-sm font-medium">No Homepage Hero Slides Configured</p>
          <p className="text-xs text-muted max-w-sm mx-auto">
            Add slides from your product catalog or create custom promotional slides with dedicated desktop and mobile images.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button  variant="outline" onClick={() => setShowAddSelector(true)} className="text-xs">
              Add from Product
            </Button>
            <Button  variant="outline" onClick={handleAddCustomBanner} className="text-xs">
              Add Custom Banner
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sliders.map((slider, index) => {
            const isExpanded = expandedIndex === index;
            const product = slider.product || products.find((p) => p.id === slider.productId);
            const isCustom = slider.productId === "custom" || !product;
            const productImages = product?.images || [];

            return (
              <div
                key={slider.id || index}
                className={`rounded-lg border transition ${
                  slider.isActive
                    ? "border-line bg-card shadow-sm"
                    : "border-line/60 bg-neutral-50/50 dark:bg-neutral-900/30 opacity-75"
                }`}
              >
                {/* Collapsed / Header Card Row */}
                <div className="p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                  {/* Reorder controls & Index badge */}
                  <div className="flex items-center gap-2">
                    <div className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() => handleMove(index, "up")}
                        className="p-1 text-muted hover:text-foreground disabled:opacity-20 transition"
                        title="Move Up"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={index === sliders.length - 1}
                        onClick={() => handleMove(index, "down")}
                        className="p-1 text-muted hover:text-foreground disabled:opacity-20 transition"
                        title="Move Down"
                      >
                        <ArrowDown size={13} />
                      </button>
                    </div>

                    <span className="w-6 h-6 rounded-full bg-neutral-100 dark:bg-neutral-800 text-[11px] font-mono flex items-center justify-center font-bold text-muted">
                      {index + 1}
                    </span>

                    {/* Desktop Thumbnail */}
                    <div className="relative w-20 aspect-[16/9] rounded overflow-hidden border border-line bg-neutral-200 dark:bg-neutral-800 shrink-0" title="Desktop Image">
                      {slider.selectedImage && (
                        <Image src={slider.selectedImage} alt={slider.title || "Desktop"} fill className="object-cover" />
                      )}
                      <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[8px] text-white text-center py-0.2">
                        Desktop
                      </span>
                    </div>

                    {/* Mobile Thumbnail */}
                    <div className="relative w-10 aspect-[3/4] rounded overflow-hidden border border-line bg-neutral-200 dark:bg-neutral-800 shrink-0" title="Mobile Image">
                      <Image
                        src={slider.mobileImage || slider.selectedImage || "/home_page_images/hero_banner_1_lavender_mobile.jpg"}
                        alt={slider.title || "Mobile"}
                        fill
                        className="object-cover"
                      />
                      <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[8px] text-white text-center py-0.2">
                        {slider.mobileImage ? "Mobile" : "Auto"}
                      </span>
                    </div>
                  </div>

                  {/* Slide Info */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold truncate">
                        {slider.title || product?.name || "Untitled Slide"}
                      </h4>
                      {isCustom ? (
                        <span className="text-[10px] font-medium bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400 px-1.5 py-0.5 rounded">
                          Custom Banner
                        </span>
                      ) : (
                        <span className="text-[10px] font-medium bg-neutral-100 dark:bg-neutral-800 text-muted px-1.5 py-0.5 rounded">
                          Linked: {product?.slug}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted truncate mt-0.5">
                      {slider.tagline || product?.category || "EXCLUSIVE"} · CTA: <span className="text-accent font-medium">{slider.ctaText || "SHOP NOW"}</span> → {slider.ctaUrl || (product ? `/product/${product.slug}` : "/shop")}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(index)}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition ${
                        slider.isActive
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800"
                          : "bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                      }`}
                    >
                      {slider.isActive ? "Active (ON)" : "Disabled (OFF)"}
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedIndex(isExpanded ? null : index)}
                      className="flex items-center gap-1 text-xs border border-line rounded px-2.5 py-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    >
                      <span>{isExpanded ? "Close" : "Edit Assets & Copy"}</span>
                      {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(index)}
                      className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 rounded transition"
                      title="Remove slide"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Expanded Detailed Asset & Copy Editing Panel */}
                {isExpanded && (
                  <div className="border-t border-line/70 bg-neutral-50/50 dark:bg-neutral-900/40 p-5 space-y-6">
                    {/* Dual Image Configuration: Independent Desktop & Mobile Hero Images */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4 rounded-lg border border-line bg-background">
                      {/* 1. Desktop Image Section */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                            <Monitor size={14} className="text-accent" />
                            <span>Desktop Banner Image</span>
                          </label>
                          <span className="text-[10px] text-muted font-mono bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                            Recommended: ~1920 × 650 px (Landscape)
                          </span>
                        </div>

                        {/* Desktop Image Preview */}
                        <div className="relative w-full aspect-[1920/650] rounded overflow-hidden border border-line bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
                          {slider.selectedImage ? (
                            <Image src={slider.selectedImage} alt="Desktop Preview" fill className="object-cover" />
                          ) : (
                            <span className="text-xs text-muted flex items-center gap-1">
                              <ImageIcon size={14} /> No desktop image selected
                            </span>
                          )}
                          {uploadingState?.index === index && uploadingState?.target === "desktop" && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs gap-2">
                              <Loader2 size={16} className="animate-spin" />
                              <span>Uploading desktop image...</span>
                            </div>
                          )}
                        </div>

                        {/* Desktop Upload & URL controls */}
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded border border-line bg-card hover:bg-accent/10 px-3 py-1.5 text-xs font-medium text-foreground transition">
                              <Upload size={13} />
                              <span>Upload Desktop Image</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                onChange={(e) => handleImageFileUpload(index, "desktop", e)}
                              />
                            </label>
                          </div>
                          <Input
                            placeholder="Or paste Desktop Image URL (e.g. /home_page_images/...)"
                            value={slider.selectedImage || ""}
                            onChange={(e) => handleFieldChange(index, "selectedImage", e.target.value.trim() ? e.target.value : null)}
                            className="text-xs h-8 font-mono"
                          />
                        </div>

                        {/* Pick from Product Gallery if available (Desktop) */}
                        {productImages.length > 0 && (
                          <div className="pt-1">
                            <span className="text-[10px] uppercase font-semibold text-muted block mb-1">
                              Or pick from product gallery (Desktop):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {productImages.map((img, imgIdx) => (
                                <button
                                  key={imgIdx}
                                  type="button"
                                  onClick={() => handleFieldChange(index, "selectedImage", img)}
                                  className={`relative w-12 h-14 rounded overflow-hidden border transition ${
                                    slider.selectedImage === img ? "border-accent ring-2 ring-accent/30" : "border-line opacity-70 hover:opacity-100"
                                  }`}
                                  title="Select as Desktop Image"
                                >
                                  <Image src={img} alt="" fill className="object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Standard presets for custom banners (Desktop) */}
                        {productImages.length === 0 && (
                          <div className="pt-1">
                            <span className="text-[10px] uppercase font-semibold text-muted block mb-1">
                              Or pick standard brand preset (Desktop):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {HERO_IMAGE_PRESETS.map((preset, pIdx) => (
                                <button
                                  key={pIdx}
                                  type="button"
                                  onClick={() => handleFieldChange(index, "selectedImage", preset.desktop)}
                                  className={`relative w-16 h-9 rounded overflow-hidden border transition ${
                                    slider.selectedImage === preset.desktop ? "border-accent ring-2 ring-accent/30" : "border-line opacity-70 hover:opacity-100"
                                  }`}
                                  title={`Select ${preset.name} Desktop`}
                                >
                                  <Image src={preset.desktop} alt={preset.name} fill className="object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 2. Mobile Image Section */}
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5">
                            <Smartphone size={14} className="text-accent" />
                            <span>Mobile Banner Image</span>
                          </label>
                          <div className="flex items-center gap-1.5">
                            {slider.mobileImage ? (
                              <span className="text-[10px] font-semibold text-emerald-800 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded">
                                ✓ Custom Mobile
                              </span>
                            ) : (
                              <span className="text-[10px] text-amber-800 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 rounded">
                                Desktop Fallback
                              </span>
                            )}
                            <span className="text-[10px] text-muted font-mono bg-neutral-100 dark:bg-neutral-800 px-1.5 py-0.5 rounded">
                              ~750 × 1000 px
                            </span>
                          </div>
                        </div>

                        {/* Mobile Image Preview */}
                        <div className="relative w-full max-w-[200px] mx-auto aspect-[3/4] rounded overflow-hidden border border-line bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center">
                          <Image
                            src={slider.mobileImage || slider.selectedImage || "/home_page_images/hero_banner_1_lavender_mobile.jpg"}
                            alt="Mobile Preview"
                            fill
                            className="object-cover"
                          />
                          {!slider.mobileImage && (
                            <span className="absolute bottom-1 inset-x-1 bg-black/75 text-[9px] text-amber-300 text-center py-0.5 rounded">
                              Auto-adapting desktop asset
                            </span>
                          )}
                          {uploadingState?.index === index && uploadingState?.target === "mobile" && (
                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white text-xs gap-2">
                              <Loader2 size={16} className="animate-spin" />
                              <span>Uploading mobile image...</span>
                            </div>
                          )}
                        </div>

                        {/* Mobile Upload & URL controls */}
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <label className="flex-1 cursor-pointer inline-flex items-center justify-center gap-1.5 rounded border border-line bg-card hover:bg-accent/10 px-3 py-1.5 text-xs font-medium text-foreground transition">
                              <Upload size={13} />
                              <span>Upload Mobile Portrait Image</span>
                              <input
                                type="file"
                                accept="image/jpeg,image/png,image/webp"
                                className="sr-only"
                                onChange={(e) => handleImageFileUpload(index, "mobile", e)}
                              />
                            </label>
                            {slider.mobileImage && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleFieldChange(index, "mobileImage", null)}
                                className="text-xs text-muted hover:text-red-600"
                                title="Reset to adapt desktop image automatically"
                              >
                                Clear (Use Fallback)
                              </Button>
                            )}
                          </div>
                          <Input
                            placeholder="Or paste Mobile Image URL (leave blank to adapt desktop)"
                            value={slider.mobileImage || ""}
                            onChange={(e) => handleFieldChange(index, "mobileImage", e.target.value.trim() ? e.target.value : null)}
                            className="text-xs h-8 font-mono"
                          />
                        </div>

                        {/* Pick from Product Gallery if available (Mobile) */}
                        {productImages.length > 0 && (
                          <div className="pt-1">
                            <span className="text-[10px] uppercase font-semibold text-muted block mb-1">
                              Or pick from product gallery (Mobile):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {productImages.map((img, imgIdx) => (
                                <button
                                  key={imgIdx}
                                  type="button"
                                  onClick={() => handleFieldChange(index, "mobileImage", img)}
                                  className={`relative w-12 h-14 rounded overflow-hidden border transition ${
                                    slider.mobileImage === img ? "border-accent ring-2 ring-accent/30" : "border-line opacity-70 hover:opacity-100"
                                  }`}
                                  title="Select as Mobile Image"
                                >
                                  <Image src={img} alt="" fill className="object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Standard presets for custom banners (Mobile) */}
                        {productImages.length === 0 && (
                          <div className="pt-1">
                            <span className="text-[10px] uppercase font-semibold text-muted block mb-1">
                              Or pick standard brand preset (Mobile):
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {HERO_IMAGE_PRESETS.map((preset, pIdx) => (
                                <button
                                  key={pIdx}
                                  type="button"
                                  onClick={() => handleFieldChange(index, "mobileImage", preset.mobile)}
                                  className={`relative w-10 h-13 rounded overflow-hidden border transition ${
                                    slider.mobileImage === preset.mobile ? "border-accent ring-2 ring-accent/30" : "border-line opacity-70 hover:opacity-100"
                                  }`}
                                  title={`Select ${preset.name} Mobile`}
                                >
                                  <Image src={preset.mobile} alt={preset.name} fill className="object-cover" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <p className="text-[11px] text-muted italic">
                          * Note: If mobile image is not provided, the hero slider automatically uses the desktop image as fallback.
                        </p>
                      </div>
                    </div>

                    {/* Copy, CTA, and Positioning Fields */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Eyebrow / Tagline
                        </label>
                        <Input
                          value={slider.tagline || ""}
                          placeholder={product?.category?.toUpperCase() || "EXCLUSIVE LAWN"}
                          onChange={(e) => handleFieldChange(index, "tagline", e.target.value)}
                          className="text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Main Headline / Title
                        </label>
                        <Input
                          value={slider.title || ""}
                          placeholder={product?.name || "Collection Title"}
                          onChange={(e) => handleFieldChange(index, "title", e.target.value)}
                          className="text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Rating / Quality Badge
                        </label>
                        <Input
                          value={slider.ratingText || ""}
                          placeholder="Handcrafted Luxury & Premium Fabrics"
                          onChange={(e) => handleFieldChange(index, "ratingText", e.target.value)}
                          className="text-xs"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block text-xs font-medium text-muted mb-1">
                          Description Copy (Subtitle)
                        </label>
                        <Input
                          value={slider.description || ""}
                          placeholder={product?.fabric ? `${product.fabric} with signature embroidery.` : "Handcrafted luxury..."}
                          onChange={(e) => handleFieldChange(index, "description", e.target.value)}
                          className="text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          CTA Button Text
                        </label>
                        <Input
                          value={slider.ctaText || ""}
                          placeholder="SHOP NOW"
                          onChange={(e) => handleFieldChange(index, "ctaText", e.target.value)}
                          className="text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          CTA Destination URL
                        </label>
                        <Input
                          value={slider.ctaUrl || ""}
                          placeholder={product ? `/product/${product.slug}` : "/shop"}
                          onChange={(e) => handleFieldChange(index, "ctaUrl", e.target.value)}
                          className="text-xs font-mono"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-muted mb-1">
                          Model Focal Point (Object Position)
                        </label>
                        <select
                          value={slider.objectPosition || "center 22%"}
                          onChange={(e) => handleFieldChange(index, "objectPosition", e.target.value)}
                          className="w-full h-9 rounded border border-line bg-background px-3 text-xs outline-none"
                        >
                          <option value="center 22%">Center 22% (Model Portrait - Recommended)</option>
                          <option value="center top">Center Top</option>
                          <option value="center center">Dead Center</option>
                          <option value="center bottom">Center Bottom</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
