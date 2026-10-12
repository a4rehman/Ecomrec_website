"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Image from "next/image";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  RotateCcw
} from "lucide-react";

interface ProductImageZoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  images: string[];
  initialIndex?: number;
  productName: string;
}

export function ProductImageZoomModal({
  isOpen,
  onClose,
  images,
  initialIndex = 0,
  productName,
}: ProductImageZoomModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [imageError, setImageError] = useState(false);
  
  const dragStart = useRef({ x: 0, y: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartDist = useRef<number | null>(null);

  // Sync index on open
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex);
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setImageError(false);
    }
  }, [isOpen, initialIndex]);

  // Lock body scroll
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Reset zoom on slide change
  const handleIndexChange = useCallback((newIndex: number) => {
    setCurrentIndex(newIndex);
    setScale(1);
    setPosition({ x: 0, y: 0 });
    setImageError(false);
  }, []);

  const handleNext = useCallback(() => {
    handleIndexChange((currentIndex + 1) % images.length);
  }, [currentIndex, images.length, handleIndexChange]);

  const handlePrev = useCallback(() => {
    handleIndexChange((currentIndex - 1 + images.length) % images.length);
  }, [currentIndex, images.length, handleIndexChange]);

  // Keyboard navigation & Esc key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight") {
        handleNext();
      } else if (e.key === "ArrowLeft") {
        handlePrev();
      } else if (e.key === "+" || e.key === "=") {
        setScale((s) => Math.min(3.5, s + 0.4));
      } else if (e.key === "-") {
        setScale((s) => {
          const next = Math.max(1, s - 0.4);
          if (next === 1) setPosition({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === "0") {
        setScale(1);
        setPosition({ x: 0, y: 0 });
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose, handleNext, handlePrev]);

  // Zoom controls
  const zoomIn = () => setScale((s) => Math.min(3.5, s + 0.5));
  const zoomOut = () => {
    setScale((s) => {
      const next = Math.max(1, s - 0.5);
      if (next === 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };
  const resetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // Mouse pan/drag handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX - position.x, y: e.clientY - position.y };
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || scale <= 1) return;
    const maxX = (window.innerWidth * (scale - 1)) / 2;
    const maxY = (window.innerHeight * (scale - 1)) / 2;
    const nextX = Math.max(-maxX, Math.min(maxX, e.clientX - dragStart.current.x));
    const nextY = Math.max(-maxY, Math.min(maxY, e.clientY - dragStart.current.y));
    setPosition({ x: nextX, y: nextY });
  };

  const handleMouseUp = () => setIsDragging(false);

  // Touch pinch and drag
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchStartDist.current = dist;
    } else if (e.touches.length === 1 && scale > 1) {
      setIsDragging(true);
      dragStart.current = {
        x: e.touches[0].clientX - position.x,
        y: e.touches[0].clientY - position.y
      };
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchStartDist.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const factor = dist / touchStartDist.current;
      setScale((s) => Math.min(3.5, Math.max(1, s * factor)));
      touchStartDist.current = dist;
    } else if (e.touches.length === 1 && isDragging && scale > 1) {
      const maxX = (window.innerWidth * (scale - 1)) / 2;
      const maxY = (window.innerHeight * (scale - 1)) / 2;
      const nextX = Math.max(-maxX, Math.min(maxX, e.touches[0].clientX - dragStart.current.x));
      const nextY = Math.max(-maxY, Math.min(maxY, e.touches[0].clientY - dragStart.current.y));
      setPosition({ x: nextX, y: nextY });
    }
  };

  const handleTouchEnd = () => {
    touchStartDist.current = null;
    setIsDragging(false);
  };

  // Double click / double tap to toggle zoom
  const handleDoubleClick = () => {
    if (scale > 1) {
      resetZoom();
    } else {
      setScale(2);
    }
  };

  if (!isOpen) return null;

  const currentImage = images[currentIndex] || "/images/hero_lawn.png";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} image viewer`}
      className="fixed inset-0 z-[100] flex flex-col bg-black/95 backdrop-blur-md select-none animate-in fade-in duration-200"
    >
      {/* Top Header Bar */}
      <div className="relative z-20 flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-black/40 border-b border-white/10 text-white">
        <div className="flex items-center gap-3">
          <span className="font-serif text-sm sm:text-base font-medium tracking-wide truncate max-w-[200px] sm:max-w-md">
            {productName}
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-white/80 font-mono">
            {currentIndex + 1} / {images.length}
          </span>
        </div>

        {/* Toolbar Controls */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            onClick={zoomOut}
            disabled={scale <= 1}
            aria-label="Zoom out"
            className="p-2 rounded-full hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition text-white"
          >
            <ZoomOut size={18} />
          </button>

          <span className="text-xs font-mono w-12 text-center text-white/80">
            {Math.round(scale * 100)}%
          </span>

          <button
            onClick={zoomIn}
            disabled={scale >= 3.5}
            aria-label="Zoom in"
            className="p-2 rounded-full hover:bg-white/15 disabled:opacity-30 disabled:hover:bg-transparent transition text-white"
          >
            <ZoomIn size={18} />
          </button>

          <button
            onClick={resetZoom}
            aria-label="Reset zoom scale"
            title="Reset fit"
            className="p-2 rounded-full hover:bg-white/15 transition text-white/80 hover:text-white"
          >
            <RotateCcw size={16} />
          </button>

          <div className="h-5 w-px bg-white/20 mx-1" />

          <button
            onClick={onClose}
            aria-label="Close image zoom viewer"
            className="p-2 rounded-full bg-white/10 hover:bg-white/25 transition text-white"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Main Interactive Stage */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={handleDoubleClick}
        className={`relative flex-1 flex items-center justify-center overflow-hidden ${
          scale > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"
        }`}
      >
        <div
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transition: isDragging ? "none" : "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)",
          }}
          className="relative max-h-[85vh] max-w-[90vw] aspect-[3/4] sm:aspect-[4/5] flex items-center justify-center"
        >
          {imageError ? (
            <div className="flex flex-col items-center justify-center text-white/60 p-8 text-center">
              <p className="text-sm">Image could not be loaded</p>
            </div>
          ) : (
            <Image
              src={currentImage}
              alt={`${productName} zoomed view - image ${currentIndex + 1}`}
              fill
              priority
              quality={95}
              sizes="90vw"
              className="object-contain pointer-events-none drop-shadow-2xl"
              onError={() => setImageError(true)}
            />
          )}
        </div>

        {/* Carousel Prev/Next Buttons */}
        {images.length > 1 && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handlePrev();
              }}
              aria-label="Previous image"
              className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 rounded-full bg-black/60 hover:bg-white/20 border border-white/15 text-white backdrop-blur-md transition shadow-lg z-30"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleNext();
              }}
              aria-label="Next image"
              className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-3 sm:p-3.5 rounded-full bg-black/60 hover:bg-white/20 border border-white/15 text-white backdrop-blur-md transition shadow-lg z-30"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>

      {/* Bottom Thumbnail Strip */}
      {images.length > 1 && (
        <div className="relative z-20 flex justify-center items-center gap-2 px-4 py-3 bg-black/50 border-t border-white/10 overflow-x-auto max-w-full">
          {images.map((thumb, idx) => (
            <button
              key={`${thumb}-${idx}`}
              onClick={() => handleIndexChange(idx)}
              aria-label={`Switch to image ${idx + 1}`}
              className={`relative h-12 w-12 sm:h-14 sm:w-14 rounded-md overflow-hidden border-2 transition shrink-0 ${
                currentIndex === idx ? "border-accent ring-2 ring-accent/50 scale-105" : "border-white/20 opacity-60 hover:opacity-100"
              }`}
            >
              <Image
                src={thumb}
                alt={`Thumbnail ${idx + 1}`}
                fill
                sizes="56px"
                className="object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                }}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
