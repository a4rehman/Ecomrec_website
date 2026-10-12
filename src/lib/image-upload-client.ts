/**
 * Client-side image upload & validation utility for Sawera Collection.
 * Validates format, size, and dimensions, then uploads to Cloudinary or falls back
 * securely to the server-side `/api/admin/upload` endpoint.
 */

export interface ImageDimensionCheck {
  width: number;
  height: number;
  aspectRatio: number;
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  dimensions?: ImageDimensionCheck;
}

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Validate image file format, size, and measure dimensions.
 */
export async function validateImageFile(
  file: File,
  options?: {
    maxSizeBytes?: number;
    recommendedWidth?: number;
    recommendedHeight?: number;
    tolerance?: number;
  }
): Promise<ImageValidationResult> {
  const maxSize = options?.maxSizeBytes || MAX_FILE_SIZE_BYTES;

  if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: `Invalid file format (${file.type || "unknown"}). Allowed formats: JPG, PNG, WebP.`,
    };
  }

  if (file.size > maxSize) {
    const mbLimit = (maxSize / (1024 * 1024)).toFixed(0);
    const actualMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      valid: false,
      error: `File size exceeds ${mbLimit}MB limit (actual: ${actualMb}MB). Please compress the image.`,
    };
  }

  // Measure natural dimensions in browser
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const aspectRatio = width / (height || 1);

      resolve({
        valid: true,
        dimensions: {
          width,
          height,
          aspectRatio,
        },
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        valid: false,
        error: "Unable to decode image. Please ensure the file is not corrupted.",
      });
    };

    img.src = objectUrl;
  });
}

/**
 * Upload an image using the project's existing upload pipeline:
 * 1. Direct Cloudinary upload (if public env credentials configured)
 * 2. Authenticated server endpoint `/api/admin/upload`
 */
export async function uploadSliderImage(file: File): Promise<string> {
  const envCloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const cloudName = envCloudName && envCloudName !== "dtafeqfp" ? envCloudName : "dtafeqpf";
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "sawera_products";

  // 1. Try Direct Cloudinary CDN
  try {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", uploadPreset);

    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: formData,
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.secure_url) {
      return data.secure_url as string;
    }
  } catch {
    // Continue to server fallback
  }

  // 2. Fallback to server endpoint
  const serverFormData = new FormData();
  serverFormData.append("file", file);

  const serverRes = await fetch("/api/admin/upload", {
    method: "POST",
    body: serverFormData,
  });

  const json = await serverRes.json().catch(() => ({}));

  if (!serverRes.ok || !json.ok || !json.url) {
    throw new Error(json.message || `Server image upload failed with status ${serverRes.status}`);
  }

  return json.url as string;
}
