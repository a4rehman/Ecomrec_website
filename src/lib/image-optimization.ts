/**
 * Cloudinary and Shopify CDN Image Optimization Utility
 *
 * Automatically injects responsive widths, modern formats (f_auto),
 * and adaptive quality (q_auto) for CDN-hosted assets.
 */

export function optimizeCdnUrl(
  url?: string | null,
  width?: number,
  quality: "auto" | "best" | "good" | "eco" | "low" | number = "auto"
): string {
  if (!url || typeof url !== "string") return url || "/images/hero_lawn.png";
  const trimmed = url.trim();

  // 1. Cloudinary CDN Transformation
  if (trimmed.includes("res.cloudinary.com") && trimmed.includes("/image/upload/")) {
    const qStr =
      typeof quality === "number"
        ? `q_${quality}`
        : quality === "auto"
        ? "q_auto"
        : `q_auto:${quality}`;
    const wStr = width && width > 0 ? `w_${width},c_limit` : "";
    const transform = ["f_auto", qStr, wStr].filter(Boolean).join(",");

    // Match /image/upload/ followed by existing transform flags or version/path
    const uploadIndex = trimmed.indexOf("/image/upload/");
    if (uploadIndex !== -1) {
      const prefix = trimmed.slice(0, uploadIndex + "/image/upload/".length);
      const rest = trimmed.slice(uploadIndex + "/image/upload/".length);

      // Check if `rest` begins with existing comma-separated transformation flags
      // e.g. "f_auto,q_auto,w_1600,c_limit/v1792328318/..." or "f_auto,q_auto:auto..."
      const match = rest.match(/^((?:[a-z]{1,4}_[^/]+,?)+)\/(.*)$/);
      if (match) {
        return `${prefix}${transform}/${match[2]}`;
      }

      return `${prefix}${transform}/${rest}`;
    }
  }

  // 2. Shopify CDN Transformation
  if (trimmed.includes("cdn.shopify.com") && width && width > 0) {
    try {
      const parsed = new URL(trimmed);
      parsed.searchParams.set("width", String(width));
      return parsed.toString();
    } catch {
      const sep = trimmed.includes("?") ? "&" : "?";
      return `${trimmed}${sep}width=${width}`;
    }
  }

  return trimmed;
}

/**
 * Builds responsive srcSet for picture/source elements
 */
export function buildResponsiveSrcSet(url: string, widths: number[]): string {
  if (!url) return "";
  const trimmed = url.trim();
  const isCdn = trimmed.includes("res.cloudinary.com") || trimmed.includes("cdn.shopify.com");
  if (!isCdn) {
    return trimmed;
  }
  return widths.map((w) => `${optimizeCdnUrl(trimmed, w)} ${w}w`).join(", ");
}
