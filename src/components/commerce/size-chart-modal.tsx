"use client";

import { useEffect, useState, useId } from "react";
import { X, Ruler } from "lucide-react";
import type { ProductSizeChart, SizeChartSection } from "@/data/products";

interface SizeChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  sizeChart?: ProductSizeChart | null;
  productName?: string;
}

/**
 * Format a measurement value based on selected unit.
 * When in "in" (inches), returns the raw/original reference value to prevent rounding drift.
 * When in "cm", converts using 1 inch = 2.54 cm, rounded to 1 decimal place.
 */
export function formatMeasurementValue(
  val: number | string | undefined,
  targetUnit: "in" | "cm"
): string {
  if (val === undefined || val === null || val === "") return "-";

  if (targetUnit === "in") {
    return String(val);
  }

  // Convert from inches to centimeters
  if (typeof val === "number") {
    const cm = Math.round(val * 2.54 * 10) / 10;
    return cm % 1 === 0 ? cm.toFixed(0) : cm.toFixed(1);
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    const num = parseFloat(trimmed);
    if (!isNaN(num) && /^-?\d+(\.\d+)?$/.test(trimmed)) {
      const cm = Math.round(num * 2.54 * 10) / 10;
      return cm % 1 === 0 ? cm.toFixed(0) : cm.toFixed(1);
    }
    // Handle ranges like "18 - 20"
    if (trimmed.includes("-")) {
      const parts = trimmed.split("-").map((p) => p.trim());
      if (parts.length === 2 && !isNaN(parseFloat(parts[0])) && !isNaN(parseFloat(parts[1]))) {
        const c1 = formatMeasurementValue(parseFloat(parts[0]), "cm");
        const c2 = formatMeasurementValue(parseFloat(parts[1]), "cm");
        return `${c1} - ${c2}`;
      }
    }
    return trimmed;
  }

  return String(val);
}

export function SizeChartModal({
  isOpen,
  onClose,
  sizeChart,
  productName,
}: SizeChartModalProps) {
  const [unit, setUnit] = useState<"in" | "cm">("in");
  const titleId = useId();

  // Reset to inches whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setUnit("in");
    }
  }, [isOpen]);

  // Lock body scroll when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // Handle ESC key to dismiss
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !sizeChart) return null;

  const sizes = sizeChart.sizes && sizeChart.sizes.length > 0
    ? sizeChart.sizes
    : ["S", "M", "L", "XL"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs transition-opacity duration-200"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[88vh] sm:max-h-[90vh] flex flex-col bg-background text-foreground rounded-t-2xl sm:rounded-2xl border border-line shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-neutral-100 dark:bg-neutral-800 flex items-center justify-center text-accent">
              <Ruler size={16} className="stroke-[1.75]" />
            </div>
            <div>
              <h2
                id={titleId}
                className="font-serif text-lg sm:text-xl font-medium tracking-[0.15em] uppercase text-foreground leading-tight"
              >
                Size Chart
              </h2>
              {productName && (
                <p className="text-xs text-muted truncate max-w-[220px] sm:max-w-xs">
                  {productName}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Unit Toggle: IN / CM */}
            <div
              className="inline-flex items-center rounded-full border border-line p-0.5 bg-neutral-100 dark:bg-neutral-800/80"
              role="group"
              aria-label="Measurement units"
            >
              <button
                type="button"
                onClick={() => setUnit("in")}
                className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  unit === "in"
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
                aria-pressed={unit === "in"}
              >
                IN
              </button>
              <button
                type="button"
                onClick={() => setUnit("cm")}
                className={`px-3 py-1 rounded-full text-xs font-semibold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                  unit === "cm"
                    ? "bg-foreground text-background shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
                aria-pressed={unit === "cm"}
              >
                CM
              </button>
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-muted hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
              aria-label="Close size chart"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {sizeChart.sections.map((section: SizeChartSection) => (
            <div key={section.title} className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-sm font-semibold tracking-wider uppercase text-foreground">
                  {section.title}
                </h3>
                <span className="text-[11px] uppercase tracking-wider text-muted font-medium">
                  Dimensions in {unit.toUpperCase()}
                </span>
              </div>

              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-neutral-50 dark:bg-neutral-900/60 border-b border-line text-xs uppercase tracking-wider text-muted font-medium">
                      <th className="py-2.5 px-3 sm:px-4 border-r border-line font-medium text-foreground">
                        Measurement
                      </th>
                      {sizes.map((s) => (
                        <th
                          key={s}
                          className="py-2.5 px-3 sm:px-4 text-center border-r border-line last:border-r-0 font-semibold text-foreground min-w-[52px]"
                        >
                          {s}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.measurements.map((m, idx) => (
                      <tr
                        key={m.label}
                        className={`transition-colors hover:bg-neutral-50/70 dark:hover:bg-neutral-800/40 ${
                          idx % 2 === 0
                            ? "bg-background"
                            : "bg-neutral-50/30 dark:bg-neutral-900/20"
                        }`}
                      >
                        <td className="py-2.5 px-3 sm:px-4 font-medium text-foreground border-r border-b border-line last:border-b-0 whitespace-nowrap">
                          {m.label}
                        </td>
                        {sizes.map((s) => (
                          <td
                            key={s}
                            className="py-2.5 px-3 sm:px-4 text-center text-muted border-r border-b border-line last:border-r-0 last:border-b-0 tabular-nums font-mono text-xs sm:text-sm"
                          >
                            {formatMeasurementValue(m.values[s], unit)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {/* Measuring Guide & Notes */}
          <div className="pt-2 border-t border-line/60 space-y-2 text-xs text-muted leading-relaxed">
            <p className="font-medium text-foreground text-xs">
              Garment Sizing Guidance
            </p>
            <ul className="list-disc list-inside space-y-1 text-muted text-[11px] sm:text-xs">
              <li>
                <strong className="text-foreground/90 font-medium">Chest:</strong> Measure across the fullest part of the chest, from underarm to underarm.
              </li>
              <li>
                <strong className="text-foreground/90 font-medium">Length:</strong> Measure from the highest point of the shoulder down to the bottom hem.
              </li>
              <li>
                <strong className="text-foreground/90 font-medium">Hips / Trouser:</strong> Measured across the widest part of the hips.
              </li>
            </ul>
            <p className="text-[11px] text-muted/80 italic pt-1">
              {sizeChart.note ||
                "Note: All measurements reflect garment specifications. Because our pieces are handcrafted by master artisans, slight variations within ±0.5 inches (1.3 cm) may occur."}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-line px-5 sm:px-6 py-3 bg-neutral-50/60 dark:bg-neutral-900/30 flex items-center justify-between text-xs text-muted">
          <span>Standard Pakistani Couture Sizing</span>
          <button
            type="button"
            onClick={onClose}
            className="text-xs uppercase font-semibold tracking-wider text-foreground hover:text-accent transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
