import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(value: number) {
  return "Rs. " + new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 0
  }).format(value);
}

export function normalizeCategory(value?: string | null): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function isValidImageUrl(image: unknown): boolean {
  if (typeof image !== "string") return false;
  const trimmed = image.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:") ||
    trimmed.startsWith("file:") ||
    trimmed.includes("fakepath") ||
    trimmed.includes("undefined") ||
    trimmed.includes("null") ||
    trimmed.startsWith("C:\\") ||
    trimmed.startsWith("D:\\")
  ) {
    return false;
  }
  return trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/");
}

