"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState, addProduct, updateProduct, deleteProduct, logoutUser, updateOrderStatus, deleteOrder, setOrders, setProducts, Order, Line } from "@/store/store";
import { Product } from "@/data/products";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { OrderNotificationData, EmailSendResult } from "@/types/email";
import Image from "next/image";
import Link from "next/link";
import { 
  Plus, Edit, Trash2, LayoutDashboard, ShoppingBag, 
  Settings, LogOut, ArrowLeft, ImagePlus, CheckCircle, Search, Eye, Shield, Key, Lock, Server, Users, Wallet, Package, TrendingUp, FileUp, SlidersHorizontal,
  Loader2, Star, X, UploadCloud, AlertCircle, Copy, Check, Printer, Phone, Mail, MapPin, Calendar, CreditCard, ExternalLink,
  RefreshCw, RotateCcw, Clock, Send
} from "lucide-react";
import { isValidImageUrl } from "@/lib/utils";
// Cloudinary unsigned upload — browser uploads directly to Cloudinary CDN
// Requires NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME and NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET
async function uploadToCloudinary(file: File): Promise<string> {
  const envCloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const cloudName = envCloudName && envCloudName !== "dtafeqfp" ? envCloudName : "dtafeqpf";
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "sawera_products";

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

    const rawMsg = data?.error?.message || `Cloudinary upload failed (HTTP ${res.status})`;
    throw new Error(rawMsg);
  } catch (directErr: any) {
    // Attempt fallback to server API endpoint (/api/admin/upload)
    try {
      const fallbackData = new FormData();
      fallbackData.append("file", file);
      const apiRes = await fetch("/api/admin/upload", {
        method: "POST",
        body: fallbackData,
      });
      const apiJson = await apiRes.json();
      if (apiRes.ok && apiJson.ok && apiJson.url) {
        return apiJson.url;
      }
    } catch {
      // Fallback failed
    }

    throw directErr;
  }
}

const CsvProductImporter = dynamic(
  () => import("@/components/admin/csv-product-importer").then((module) => module.CsvProductImporter),
  { ssr: false, loading: () => <div className="mb-7 rounded border border-line p-5 text-sm text-muted">Loading CSV import tools…</div> },
);

const HomeSliderManager = dynamic(
  () => import("@/components/admin/home-slider-manager").then((module) => module.HomeSliderManager),
  { ssr: false, loading: () => <div className="p-8 text-center text-sm text-muted">Loading Home Slider manager…</div> },
);

export default function AdminPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  
  const { products, user, orders } = useSelector((s: RootState) => s.commerce);
  const [activeTab, setActiveTab] = useState<"dashboard" | "products" | "slider" | "orders" | "mail" | "users" | "security">("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [authorized, setAuthorized] = useState(false);

  const [users, setUsers] = useState<{ id: string; name: string; email: string; role: string; phone: string | null; city: string | null; emailVerified: boolean; createdAt: string }[]>([]);

  // Outgoing Order Email Logs States
  const [mailLogs, setMailLogs] = useState<{
    id: string;
    orderId: string | null;
    customerName: string | null;
    recipient: string;
    sender: string | null;
    emailType: string;
    subject: string;
    status: string;
    attempts: number;
    messageId: string | null;
    response: string | null;
    errorMessage: string | null;
    createdAt: string;
    updatedAt: string;
  }[]>([]);
  const [mailStats, setMailStats] = useState({ total: 0, sent: 0, failed: 0, pending: 0 });
  const [mailLoading, setMailLoading] = useState(false);
  const [mailSearch, setMailSearch] = useState("");
  const [mailStatusFilter, setMailStatusFilter] = useState("all");
  const [mailTypeFilter, setMailTypeFilter] = useState("all");
  const [mailPage, setMailPage] = useState(1);
  const [mailTotalPages, setMailTotalPages] = useState(1);
  const [mailTotalCount, setMailTotalCount] = useState(0);
  const [selectedMailDetails, setSelectedMailDetails] = useState<any | null>(null);
  const [resendingLogId, setResendingLogId] = useState<string | null>(null);

  // Admin Security & Password States
  const [adminProfile, setAdminProfile] = useState<{ name: string; email: string } | null>(null);
  const [adminCurrentPass, setAdminCurrentPass] = useState("");
  const [adminNewPass, setAdminNewPass] = useState("");
  const [adminConfirmPass, setAdminConfirmPass] = useState("");
  const [secMsg, setSecMsg] = useState({ text: "", error: false });

  // Form states for Add/Edit
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<Order | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string>("");

  const copyToClipboard = (text: string, label: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text);
      setCopyFeedback(label);
      setTimeout(() => setCopyFeedback(""), 2000);
    }
  };

  const [showForm, setShowForm] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [showCsvImport, setShowCsvImport] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Luxury Lawn");
  const [brand, setBrand] = useState("Sawera Collection");
  const [price, setPrice] = useState(0);
  const [compareAt, setCompareAt] = useState(0);
  const [showSaleBadge, setShowSaleBadge] = useState(true);
  const [badge, setBadge] = useState("");
  const [sku, setSku] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [description, setDescription] = useState("");
  const [fabric, setFabric] = useState("Premium Lawn");
  const [stock, setStock] = useState(10);
  const [salePrice, setSalePrice] = useState<number>(0);
  const [saleEnd, setSaleEnd] = useState(""); // ISO date string
  const [status, setStatus] = useState<"draft" | "published">("published");
  const [colorsInput, setColorsInput] = useState("Pastel Mint, Powder Pink, Ivory");
  const [sizesSelected, setSizesSelected] = useState<string[]>([ "M", "L"]);
  const [imageFiles, setImageFiles] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadProgress, setUploadProgress] = useState("");
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [uploadErrorMsg, setUploadErrorMsg] = useState("");
  const [notification, setNotification] = useState("");
  const [productError, setProductError] = useState("");
  const [productsLoading, setProductsLoading] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  const sizeOptions = [ "XS", "S", "M", "L", "XL"];

  const buildAdminOrderNotificationData = (orderId: string, actionType: OrderNotificationData["actionType"]): OrderNotificationData | null => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return null;

    return {
      customerName: order.name,
      customerEmail: order.email || "Not provided",
      customerPhone: order.phone,
      orderId: order.id,
      products: order.items
        .map((item) => {
          const product = products.find((p) => p.id === item.id || p.id === item.productId || p.slug === item.id || p.slug === item.productId);
          const pName = item.productName || item.name || product?.name || "Sawera Collection Suit";
          const uPrice = item.unitPrice ?? item.price ?? product?.price ?? 0;
          const qty = item.qty || item.quantity || 1;

          return {
            productName: pName,
            quantity: qty,
            size: item.size || "Standard",
            color: item.color || "Standard",
            unitPrice: uPrice,
            lineTotal: uPrice * qty
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item)),
      totalAmount: order.total,
      shippingAddress: `${order.address}, ${order.city}, ${order.zip}`,
      dateTime: new Date().toLocaleString(),
      actionType
    };
  };

  const fetchOrdersFromDb = () => {
    fetch("/api/orders", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.orders) {
          dispatch(setOrders(data.orders));
        }
      })
      .catch((err) => console.error("Error fetching orders:", err));
  };

  const fetchProductsFromDb = async () => {
    setProductsLoading(true);
    setProductError("");
    try {
      const res = await fetch("/api/products?includeUnpublished=true", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.ok || !Array.isArray(data.products)) throw new Error(data.message || "Unable to load products from the database.");
      dispatch(setProducts(data.products));
      return data.products as Product[];
    } catch (err) {
      console.error("Error fetching products:", err);
      setProductError(err instanceof Error ? err.message : "Unable to load products from the database.");
      return null;
    } finally {
      setProductsLoading(false);
    }
  };

  const fetchUsersFromDb = () => {
    fetch("/api/users", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (data.ok && data.users) {
          setUsers(data.users);
        }
      })
      .catch((err) => console.error("Error fetching users:", err));
  };

  const handleDeleteUserClick = async (id: string, name: string) => {
    if (confirm(`Delete user "${name}"? This cannot be undone.`)) {
      try {
        const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (data.ok) {
          showToast("User deleted successfully!");
          fetchUsersFromDb();
        } else {
          alert(data.message || "Failed to delete user.");
        }
      } catch (err) {
        console.error("Failed to delete user:", err);
        alert("Failed to delete user.");
      }
    }
  };

  const formatEmailTypeLabel = (type: string) => {
    switch (type) {
      case "customer_order_confirmation":
        return "Customer Confirmation";
      case "admin_order_notification":
        return "Admin Order Alert";
      case "order_status_update":
        return "Status Update";
      case "support_request":
        return "Support Message";
      default:
        return (type || "Unknown").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
  };

  const fetchMailLogs = async (
    page = mailPage,
    search = mailSearch,
    status = mailStatusFilter,
    type = mailTypeFilter
  ) => {
    setMailLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", "15");
      if (search.trim()) params.set("search", search.trim());
      if (status && status !== "all") params.set("status", status);
      if (type && type !== "all") params.set("type", type);

      const res = await fetch(`/api/admin/mail?${params.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setMailLogs(data.logs || []);
        setMailTotalPages(data.pagination?.totalPages || 1);
        setMailTotalCount(data.pagination?.totalCount || 0);
        if (data.stats) {
          setMailStats(data.stats);
        }
      }
    } catch (err) {
      console.error("Error fetching mail logs:", err);
    } finally {
      setMailLoading(false);
    }
  };

  const handleResendEmail = async (log: { id: string; orderId: string | null; emailType: string; recipient: string }) => {
    if (!confirm(`Are you sure you want to resend this ${formatEmailTypeLabel(log.emailType)} to ${log.recipient}?`)) {
      return;
    }
    setResendingLogId(log.id);
    try {
      const res = await fetch("/api/admin/mail/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          logId: log.id,
          orderId: log.orderId,
          emailType: log.emailType,
          recipient: log.recipient
        })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        showToast(`Email resent successfully to ${log.recipient}!`);
        await fetchMailLogs(mailPage, mailSearch, mailStatusFilter, mailTypeFilter);
        if (selectedMailDetails && selectedMailDetails.id === log.id && data.log) {
          setSelectedMailDetails(data.log);
        }
      } else {
        alert(data.message || "Failed to resend email.");
      }
    } catch (err: any) {
      alert(`Error resending email: ${err?.message || "Unknown error"}`);
    } finally {
      setResendingLogId(null);
    }
  };

  // Authenticate user & Fetch orders from MySQL DB
  useEffect(() => {
    const storedUser = localStorage.getItem("jahanara_user");
    if (!storedUser) {
      router.push("/login");
      return;
    }
    
    try {
      const parsedUser = JSON.parse(storedUser);
      if (parsedUser.role !== "admin") {
        router.push("/login");
      } else {
        setAuthorized(true);
        setAdminProfile({ name: parsedUser.name || "Administrator", email: parsedUser.email || "" });
        fetchOrdersFromDb();
        fetchUsersFromDb();
        void fetchProductsFromDb();
      }
    } catch (e) {
      router.push("/login");
    }
  }, [user, router, dispatch]);

  useEffect(() => {
    if (authorized && (activeTab === "orders" || activeTab === "dashboard")) {
      fetchOrdersFromDb();
    }
  }, [activeTab, authorized]);

  useEffect(() => {
    if (authorized && (activeTab === "products" || activeTab === "dashboard")) void fetchProductsFromDb();
  }, [activeTab, authorized]);

  useEffect(() => {
    if (authorized && (activeTab === "users" || activeTab === "dashboard")) {
      fetchUsersFromDb();
    }
  }, [activeTab, authorized]);

  useEffect(() => {
    if (authorized && activeTab === "mail") {
      fetchMailLogs(mailPage, mailSearch, mailStatusFilter, mailTypeFilter);
    }
  }, [activeTab, authorized, mailPage, mailStatusFilter, mailTypeFilter]);

  const handleSizeToggle = (sz: string) => {
    if (sizesSelected.includes(sz)) {
      setSizesSelected(sizesSelected.filter((s) => s !== sz));
    } else {
      setSizesSelected([...sizesSelected, sz]);
    }
  };

  // Upload images directly to Cloudinary (browser → Cloudinary CDN, no server route needed)
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileList = Array.from(files);
    setUploadErrorMsg("");

    // Frontend validation: format and size
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    for (const file of fileList) {
      if (!allowedTypes.includes(file.type.toLowerCase())) {
        setUploadStatus("error");
        setUploadErrorMsg(`"${file.name}": Image must be JPG, PNG, or WEBP.`);
        e.target.value = "";
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setUploadStatus("error");
        setUploadErrorMsg(`"${file.name}": Image size is too large (maximum 10MB per file).`);
        e.target.value = "";
        return;
      }
    }

    setUploadingImages(true);
    setUploadStatus("uploading");

    const uploadedUrls: string[] = [];
    const errors: string[] = [];

    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      setUploadProgress(`Uploading ${i + 1} of ${fileList.length}: ${file.name}…`);
      try {
        const url = await uploadToCloudinary(file);
        uploadedUrls.push(url);
      } catch (err: any) {
        errors.push(`${file.name}: ${err?.message || "Upload failed"}`);
      }
    }

    if (uploadedUrls.length > 0) {
      setImageFiles((prev) => [...prev, ...uploadedUrls]);
      if (errors.length === 0) {
        setUploadStatus("success");
        setUploadProgress(
          `✓ Uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? "s" : ""} successfully to Cloudinary!`
        );
      } else {
        setUploadStatus("error");
        setUploadErrorMsg(
          `Uploaded ${uploadedUrls.length} photo(s), but failed for: ${errors.join(", ")}`
        );
      }
      setTimeout(() => {
        if (errors.length === 0) {
          setUploadStatus("idle");
          setUploadProgress("");
        }
      }, 5000);
    } else {
      setUploadStatus("error");
      setUploadErrorMsg(
        errors.join(", ") || "Upload failed. Check that Cloudinary environment variables are set in Vercel."
      );
    }

    setUploadingImages(false);
    e.target.value = "";
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrl.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://") && !trimmed.startsWith("/")) {
      setUploadStatus("error");
      setUploadErrorMsg("URL must start with http://, https://, or /");
      return;
    }
    if (!imageFiles.includes(trimmed)) {
      setImageFiles((prev) => [...prev, trimmed]);
    }
    setImageUrl("");
    setUploadStatus("idle");
    setUploadErrorMsg("");
  };

  const handleRemoveImage = (indexToRemove: number) => {
    setImageFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSetPrimaryImage = (indexToPrimary: number) => {
    setImageFiles((prev) => {
      const target = prev[indexToPrimary];
      const rest = prev.filter((_, idx) => idx !== indexToPrimary);
      return [target, ...rest];
    });
  };

  const handleClearImages = () => {
    setImageFiles([]);
    setImageUrl("");
    setUploadStatus("idle");
    setUploadErrorMsg("");
    setUploadProgress("");
  };

  const resetForm = () => {
    setName("");
    setCategory("Luxury Lawn");
    setBrand("Sawera Collection");
    setPrice(0);
    setCompareAt(0);
    setShowSaleBadge(true);
    setBadge("");
    setSku("");
    setTagsInput("");
    setDescription("");
    setFabric("Premium Lawn");
    setStock(10);
    setSalePrice(0);
    setSaleEnd("");
    setStatus("published");
    setColorsInput("Pastel Mint, Powder Pink, Ivory");
    setSizesSelected([ "M", "L"]);
    setImageFiles([]);
    setImageUrl("");
    setUploadingImages(false);
    setUploadProgress("");
    setUploadStatus("idle");
    setUploadErrorMsg("");
    setEditMode(false);
    setSelectedProductId("");
  };

  const handleEditClick = (p: Product) => {
    setEditMode(true);
    setSelectedProductId(p.id);
    setName(p.name);
    setCategory(p.category);
    setBrand(p.brand);
    setPrice(p.price);
    setCompareAt(p.compareAt || 0);
    setShowSaleBadge(!((p.tags || []).includes("hide-sale-badge") || (p.tags || []).includes("no-sale-badge") || p.showSaleBadge === false));
    setBadge(p.badge || "");
    setSku(p.sku || "");
    setTagsInput((p.tags || []).join(", "));
    setDescription(p.description);
    setFabric(p.fabric);
    setStock(p.stock);
    setSalePrice(p.salePrice || 0);
    setSaleEnd(p.saleEnd || "");
    setStatus(p.status || "published");
    setColorsInput(p.colors.join(", "));
    setSizesSelected(p.sizes);
    setImageFiles(p.images);
    setShowForm(true);
  };

  const handleDeleteClick = async (id: string) => {
    if (confirm("Are you sure you want to delete this product?")) {
      try {
        const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.message || "Failed to delete product.");
        dispatch(deleteProduct(id));
        await fetchProductsFromDb();
        showToast("Product deleted successfully!");
      } catch (err) {
        console.error("Failed to delete product from DB:", err);
        setProductError(err instanceof Error ? err.message : "Failed to delete product.");
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedProductIds.length === 0) return;
    const count = selectedProductIds.length;
    if (!confirm(`Are you sure you want to permanently delete ${count} selected product${count > 1 ? "s" : ""}? This action cannot be undone.`)) {
      return;
    }

    setIsBulkProcessing(true);
    let successCount = 0;
    let failedCount = 0;

    for (const id of selectedProductIds) {
      try {
        const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok) {
          dispatch(deleteProduct(id));
          successCount++;
        } else {
          failedCount++;
        }
      } catch (err) {
        failedCount++;
      }
    }

    await fetchProductsFromDb();
    setSelectedProductIds([]);
    setIsBulkProcessing(false);

    if (failedCount === 0) {
      showToast(`Successfully deleted ${successCount} product${successCount > 1 ? "s" : ""}!`);
    } else {
      showToast(`Deleted ${successCount} product(s), ${failedCount} failed.`);
    }
  };

  const handleBulkStatusChange = async (newStatus: "draft" | "published") => {
    if (selectedProductIds.length === 0) return;
    setIsBulkProcessing(true);
    let successCount = 0;

    for (const id of selectedProductIds) {
      try {
        const res = await fetch(`/api/products/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.ok && data.product) {
          dispatch(updateProduct(data.product));
          successCount++;
        }
      } catch {
        // continue
      }
    }

    await fetchProductsFromDb();
    setIsBulkProcessing(false);
    showToast(`Updated ${successCount} product${successCount > 1 ? "s" : ""} to ${newStatus}!`);
  };

  const handleOrderStatusChange = async (id: string, status: string) => {
    dispatch(updateOrderStatus({ id, status }));
    showToast(`Order #${id} status updated to ${status}`);

    // Sync to database (also sends customer email)
    try {
      await fetch(`/api/orders/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
    } catch (err) {
      console.error("Failed to sync status to DB:", err);
    }
  };

  const handleDeleteOrderClick = async (id: string) => {
    if (confirm("Are you sure you want to delete this order?")) {
      dispatch(deleteOrder(id));
      showToast("Order deleted successfully!");
      try {
        await fetch(`/api/orders/${id}`, { method: "DELETE" });
      } catch (err) {
        console.error("Failed to delete order from DB:", err);
      }
    }
  };

  const showToast = (msg: string) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification("");
    }, 4000);
  };

  const handleAdminPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecMsg({ text: "", error: false });

    if (adminNewPass !== adminConfirmPass) {
      setSecMsg({ text: "New passwords do not match", error: true });
      return;
    }

    // Always read fresh email from localStorage to avoid stale Redux state
    const storedUser = localStorage.getItem("jahanara_user");
    const parsedUser = storedUser ? JSON.parse(storedUser) : null;
    const adminEmail = (parsedUser?.email || user?.email || "").trim().toLowerCase();

    if (!adminEmail) {
      setSecMsg({ text: "Cannot determine admin email. Please log out and log back in.", error: true });
      return;
    }

    try {
      const res = await fetch("/api/user/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: adminEmail,
          currentPassword: adminCurrentPass,
          newPassword: adminNewPass
        })
      });
      const data = await res.json();
      if (data.ok) {
        setSecMsg({ text: "Admin password updated successfully!", error: false });
        setAdminCurrentPass("");
        setAdminNewPass("");
        setAdminConfirmPass("");
      } else {
        setSecMsg({ text: data.message || "Failed to update password", error: true });
      }
    } catch (err: any) {
      setSecMsg({ text: err.message || "Error changing password", error: true });
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProduct) return;
    if (uploadingImages) {
      alert("Please wait until image uploads have completed before publishing.");
      return;
    }
    
    if (!name || !description || Number(price) <= 0) {
      alert("Name, Description, and a valid Price are required.");
      return;
    }

    // Combine uploaded files and input URL
    const combined = [...imageFiles];
    if (imageUrl.trim() && !combined.includes(imageUrl.trim()) && isValidImageUrl(imageUrl.trim())) {
      combined.push(imageUrl.trim());
    }
    const finalImages = combined.filter(isValidImageUrl);
    if (finalImages.length === 0) {
      finalImages.push("/images/hero_lawn.png"); // fallback default image
    }

    const productSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const colors = colorsInput.split(",").map((c) => c.trim()).filter(Boolean);

    let finalTags = tagsInput.split(",").map((tag) => tag.trim()).filter(Boolean);
    if (!showSaleBadge) {
      if (!finalTags.includes("hide-sale-badge")) finalTags.push("hide-sale-badge");
    } else {
      finalTags = finalTags.filter((t) => t !== "hide-sale-badge" && t !== "no-sale-badge");
    }

    const productData: Product = {
      id: editMode ? selectedProductId : `p-${Date.now()}`,
      slug: productSlug,
      name,
      category,
      brand,
      price: Number(price),
      compareAt: Number(compareAt) > 0 ? Number(compareAt) : undefined,
      rating: editMode ? products.find(p => p.id === selectedProductId)?.rating || 4.8 : 5.0,
      reviews: editMode ? products.find(p => p.id === selectedProductId)?.reviews || 1 : 1,
      badge: badge || undefined,
      sku: sku || undefined,
      tags: finalTags,
      showSaleBadge,
      colors,
      sizes: sizesSelected.length > 0 ? sizesSelected : ["M", "L"],
      images: finalImages,
      description,
      fabric,
      stock: Number(stock),
      salePrice: Number(salePrice) > 0 ? Number(salePrice) : undefined,
      saleEnd: saleEnd || undefined,
      status,
      isActive: true,
    };

    setSavingProduct(true);
    setProductError("");
    try {
      const res = await fetch(editMode ? `/api/products/${selectedProductId}` : "/api/products", {
        method: editMode ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productData)
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.product) throw new Error(data.message || "Failed to save product.");

      // Only the product confirmed by MySQL is allowed into application state.
      if (editMode) dispatch(updateProduct(data.product));
      else dispatch(addProduct(data.product));
      await fetchProductsFromDb();
      showToast(editMode ? "Product updated successfully!" : "Product added successfully!");
      setShowForm(false);
      setShowCsvImport(false);
      resetForm();
    } catch (err) {
      console.error("Failed to save product to DB:", err);
      setProductError(err instanceof Error ? err.message : "Failed to save product.");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleLogout = () => {
    void fetch("/api/auth/logout", { method: "POST" });
    dispatch(logoutUser());
    localStorage.removeItem("jahanara_user");
    router.push("/login");
  };

  const loadImportedProductIntoForm = (product: Partial<Product>) => {
    setEditMode(false);
    setSelectedProductId("");
    setName(product.name || "");
    setCategory(product.category || "Luxury Lawn");
    setBrand(product.brand || "Sawera Collection");
    setPrice(product.price || 0);
    setCompareAt(product.compareAt || 0);
    setShowSaleBadge(!((product.tags || []).includes("hide-sale-badge") || (product.tags || []).includes("no-sale-badge") || product.showSaleBadge === false));
    setBadge(product.badge || "");
    setSku(product.sku || "");
    setTagsInput((product.tags || []).join(", "));
    setDescription(product.description || "");
    setFabric(product.fabric || "Pure Lawn");
    setStock(product.stock || 0);
    setColorsInput((product.colors || []).join(", "));
    setSizesSelected(product.sizes?.length ? product.sizes : ["M", "L"]);
    setImageFiles(product.images || []);
    setStatus(product.status || "draft");
    setShowCsvImport(false);
    showToast("CSV row loaded into the Add Suit form. Review it, then save.");
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    p.brand.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const allFilteredSelected =
    filteredProducts.length > 0 &&
    filteredProducts.every((p) => selectedProductIds.includes(p.id));
  const someFilteredSelected =
    filteredProducts.some((p) => selectedProductIds.includes(p.id)) && !allFilteredSelected;

  const handleSelectAllToggle = () => {
    if (allFilteredSelected) {
      setSelectedProductIds((prev) => prev.filter((id) => !filteredProducts.some((p) => p.id === id)));
    } else {
      const set = new Set(selectedProductIds);
      filteredProducts.forEach((p) => set.add(p.id));
      setSelectedProductIds(Array.from(set));
    }
  };

  const handleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  if (!authorized) {
    return (
      <div className="container-lux py-32 text-center">
        <p className="text-xl font-serif text-muted">Checking administrator credentials...</p>
      </div>
    );
  }

  return (
    <section className="container-lux py-10">
      {notification && (
        <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-foreground text-background px-6 py-4 rounded shadow-2xl border border-accent animate-pulse text-xs tracking-wider uppercase font-semibold">
          <CheckCircle size={16} className="text-accent" /> {notification}
        </div>
      )}
      {productError && (
        <div role="alert" className="fixed top-5 right-5 z-50 max-w-md rounded border border-red-300 bg-red-50 px-6 py-4 text-sm text-red-800 shadow-2xl">
          <strong>Product action failed.</strong> {productError}
        </div>
      )}

      <div className="flex flex-col gap-6 md:flex-row md:items-center justify-between border-b border-line pb-8 mb-8">
        <div>
          <span className="tracked-luxury text-xs text-accent">Studio Admin</span>
          <h1 className="font-serif text-6xl">Sawera Atelier</h1>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/shop">
            <Button variant="outline" className="flex items-center gap-2">
              <Eye size={16} /> View Shop
            </Button>
          </Link>
          <Button variant="outline" onClick={handleLogout} className="flex items-center gap-2 border-red-200 text-red-600 hover:bg-red-50">
            <LogOut size={16} /> Log Out
          </Button>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* Admin Navigation */}
        <aside className="space-y-2">
          <button
            onClick={() => { setActiveTab("dashboard"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "dashboard" && !showForm ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><LayoutDashboard size={16} /> Dashboard</span>
          </button>
          <button
            onClick={() => { setActiveTab("products"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "products" && !showForm ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><ShoppingBag size={16} /> Manage Products</span>
          </button>
          <button
            onClick={() => { setActiveTab("slider"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "slider" && !showForm ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><SlidersHorizontal size={16} /> Home Hero Slider</span>
          </button>
          <button
            onClick={() => { setActiveTab("orders"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "orders" ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><LayoutDashboard size={16} /> Customer Orders ({orders.length})</span>
          </button>
          <button
            onClick={() => { setActiveTab("mail"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "mail" ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><Mail size={16} /> Mail</span>
          </button>
          <button
            onClick={() => { setActiveTab("users"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "users" ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><Users size={16} /> Registered Users ({users.length})</span>
          </button>
          <button
            onClick={() => { setActiveTab("security"); setShowForm(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold transition ${
              activeTab === "security" ? "bg-foreground text-background" : "hover:bg-neutral-100 dark:hover:bg-neutral-900 text-muted"
            }`}
          >
            <span className="flex items-center gap-3"><Shield size={16} /> Privacy & Security</span>
          </button>
          <button
            onClick={() => { setShowForm(true); setEditMode(false); resetForm(); setShowCsvImport(false); }}
            className={`w-full text-left px-5 py-4 rounded text-sm uppercase tracking-wider font-semibold border border-dashed border-accent text-accent hover:bg-accent/5 transition mt-4`}
          >
            <span className="flex items-center gap-3"><Plus size={16} /> Add New Suit</span>
          </button>
        </aside>

        {/* Admin Contents */}
        <main className="glass p-6 md:p-8 rounded min-h-[500px]">
          {showForm ? (
            /* CRUD Add/Edit Form */
            <div>
              <div className="flex items-center gap-4 mb-8">
                <button onClick={() => setShowForm(false)} className="hover:text-accent transition">
                  <ArrowLeft size={20} />
                </button>
                <h2 className="font-serif text-4xl">{editMode ? "Edit Creation" : "Publish New Creation"}</h2>
                {!editMode && <Button type="button" variant="outline" className="ml-auto" onClick={() => setShowCsvImport((visible) => !visible)}><FileUp size={15} /> {showCsvImport ? "Manual Entry" : "Import File"}</Button>}
              </div>

              {showCsvImport && <CsvProductImporter onLoadProduct={loadImportedProductIntoForm} onImported={async () => { await fetchProductsFromDb(); showToast("Database-confirmed import is now synced with admin products."); }} />}

              <form onSubmit={handleSaveProduct} className="grid gap-6">
                <div className="grid gap-6 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Suit Name *
                    <Input className="mt-2" placeholder="e.g. Sawera Organza Peshwas" value={name} onChange={(e) => setName(e.target.value)} required />
                  </label>
                  <label className="block text-sm font-medium">
                    Category *
                    <select
                      className="mt-2 h-11 w-full border border-line bg-background px-3 rounded text-sm focus-ring"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option>Luxury Lawn</option>
                      <option>Printed Lawn</option>
                      <option>Festive Chiffon</option>
                      <option>Everyday Essentials</option>
                      <option>Bridal & Couture</option>
                      <option>Winter Festive</option>
                      <option>Sale</option>
                    </select>
                  </label>
                  <label className="block text-sm font-medium">
                    Publishing Status *
                    <select className="mt-2 h-11 w-full border border-line bg-background px-3 rounded text-sm focus-ring" value={status} onChange={(e) => setStatus(e.target.value as "draft" | "published")}>
                      <option value="published">Published — visible on website</option>
                      <option value="draft">Draft — admin only</option>
                    </select>
                  </label>
                </div>

                <div className="grid gap-6 sm:grid-cols-3">
                  <label className="block text-sm font-medium">
                    Brand Name *
                    <Input className="mt-2" placeholder="e.g. Sawera Collection" value={brand} onChange={(e) => setBrand(e.target.value)} required />
                  </label>
                  <label className="block text-sm font-medium">
                    Price (PKR) *
                    <Input className="mt-2" type="number" min="0" value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} required />
                  </label>
                  <label className="block text-sm font-medium">
                    Compare At Price (PKR)
                    <Input className="mt-2" type="number" min="0" value={compareAt || ""} onChange={(e) => setCompareAt(Number(e.target.value))} />
                  </label>
                  <label className="block text-sm font-medium">
                    SKU
                    <Input className="mt-2" placeholder="e.g. ZL-001" value={sku} onChange={(e) => setSku(e.target.value)} />
                  </label>
                </div>

                <label className="block text-sm font-medium">
                  Product Tags (separated by commas)
                  <Input className="mt-2" placeholder="New, Lawn, Festive" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
                </label>

                {/* Promotion & Sale Settings */}
                <div className="space-y-4 border border-line/60 rounded-lg p-5 bg-panel/40">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-line/40 pb-3">
                    <div>
                      <span className="text-sm font-semibold tracking-wide uppercase text-accent">Sale & Discount Controls</span>
                      <p className="text-xs text-muted mt-0.5">Control original/sale price hierarchy and the red % OFF badge</p>
                    </div>
                    <label className="flex items-center gap-2.5 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showSaleBadge}
                        onChange={(e) => setShowSaleBadge(e.target.checked)}
                        className="h-4 w-4 rounded border-line text-accent focus:ring-accent accent-accent"
                      />
                      <span className="text-sm font-medium">Show Sale Badge (% OFF)</span>
                    </label>
                  </div>

                  {/* Auto-calculated discount banner */}
                  {Number(compareAt) > Number(price) && Number(price) > 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded bg-accent/10 border border-accent/20 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-accent px-2 py-0.5 rounded bg-accent/20">
                          {Math.round(((Number(compareAt) - Number(price)) / Number(compareAt)) * 100)}% OFF
                        </span>
                        <span className="text-foreground">
                          Original: <s className="text-muted">Rs. {Number(compareAt).toLocaleString()}</s> → Selling: <strong>Rs. {Number(price).toLocaleString()}</strong>
                        </span>
                      </div>
                      <span className="font-medium text-muted">
                        {showSaleBadge ? "Badge will display on product image" : "Badge is hidden (prices still reflect discount)"}
                      </span>
                    </div>
                  ) : Number(compareAt) > 0 && Number(compareAt) <= Number(price) ? (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Note: Compare At Price is equal to or less than Price. For a sale to be valid, Compare At Price must be higher than Selling Price.
                    </p>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-3">
                    <label className="block text-sm font-medium">
                      Quick Discount (% Helper)
                      <Input
                        className="mt-2"
                        type="number"
                        min="1"
                        max="99"
                        placeholder="e.g. 30"
                        value={
                          Number(compareAt) > Number(price) && Number(price) > 0
                            ? Math.round(((Number(compareAt) - Number(price)) / Number(compareAt)) * 100)
                            : ""
                        }
                        onChange={(e) => {
                          const pct = Number(e.target.value);
                          if (pct > 0 && pct < 100 && Number(compareAt) > 0) {
                            setPrice(Math.round(Number(compareAt) * (1 - pct / 100)));
                          }
                        }}
                      />
                      <span className="mt-1 block text-[11px] text-muted">Auto-calculates Price from Compare At</span>
                    </label>

                    <label className="block text-sm font-medium">
                      Sale Price (PKR) - Optional
                      <Input className="mt-2" type="number" min="0" value={salePrice || ""} onChange={(e) => setSalePrice(Number(e.target.value))} />
                      <span className="mt-1 block text-[11px] text-muted">Legacy override if separate from Price</span>
                    </label>

                    <label className="block text-sm font-medium">
                      Sale End Date - Optional
                      <Input className="mt-2" type="datetime-local" value={saleEnd} onChange={(e) => setSaleEnd(e.target.value)} />
                      <span className="mt-1 block text-[11px] text-muted">Triggers countdown timer when set</span>
                    </label>
                  </div>
                </div>

                <div className="grid gap-6 sm:grid-cols-3">
                  <label className="block text-sm font-medium">
                    Fabric Type
                    <Input className="mt-2" placeholder="e.g. Pure Lawn + Silk Dupatta" value={fabric} onChange={(e) => setFabric(e.target.value)} />
                  </label>
                  <label className="block text-sm font-medium">
                    Stock Availability *
                    <Input className="mt-2" type="number" min="0" value={stock || ""} onChange={(e) => setStock(Number(e.target.value))} required />
                  </label>
                  <label className="block text-sm font-medium">
                    Product Ribbon Badge
                    <Input className="mt-2" placeholder="e.g. New, Bestseller, 15% OFF" value={badge} onChange={(e) => setBadge(e.target.value)} />
                  </label>
                </div>

                <div className="grid gap-6 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Available Colors (separated by commas)
                    <Input className="mt-2" placeholder="Ivory, Powder Pink, Mint" value={colorsInput} onChange={(e) => setColorsInput(e.target.value)} />
                  </label>
                  <div>
                    <span className="block text-sm font-medium mb-3">Sizes Available</span>
                    <div className="flex flex-wrap gap-3 mt-1">
                      {sizeOptions.map((sz) => (
                        <label key={sz} className="flex items-center gap-2 cursor-pointer border border-line px-3 py-2 rounded text-xs select-none">
                          <input
                            type="checkbox"
                            checked={sizesSelected.includes(sz)}
                            onChange={() => handleSizeToggle(sz)}
                            className="accent-[var(--accent)]"
                          />
                          {sz}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="block text-sm font-medium">
                  Suit Description *
                  <textarea
                    rows={4}
                    className="mt-2 w-full border border-line bg-background p-4 rounded text-sm focus-ring outline-none resize-none"
                    placeholder="Provide a luxurious copy describing embroidery, panel flow, and dupatta designs..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    required
                  />
                </label>

                {/* Upload Image Section */}
                <div className="border border-line rounded p-5 bg-background/50 grid gap-4">
                  <div className="flex items-center justify-between">
                    <h3 className="tracked-luxury text-xs text-accent font-semibold flex items-center gap-2">
                      <ImagePlus size={14} /> Product Images & Gallery
                    </h3>
                    {uploadingImages && (
                      <span className="flex items-center gap-1.5 text-xs text-accent font-medium">
                        <Loader2 className="animate-spin" size={13} /> {uploadProgress}
                      </span>
                    )}
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block text-sm">
                      <span className="font-medium">Upload Photos from Device</span>
                      <span className="block text-[11px] text-muted mb-2">Select 1 or more images (JPG, PNG, WEBP — max 10MB each)</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        multiple
                        disabled={uploadingImages}
                        onChange={handleImageUpload}
                        className="block w-full text-xs text-muted file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-foreground file:text-background hover:file:opacity-85 file:cursor-pointer disabled:opacity-50"
                      />
                    </label>

                    <div>
                      <span className="block text-sm font-medium">Or Paste Image Web URL</span>
                      <span className="block text-[11px] text-muted mb-2">Paste a direct public image link (e.g. https://...)</span>
                      <div className="flex gap-2">
                        <Input
                          placeholder="https://example.com/suit.jpg"
                          value={imageUrl}
                          disabled={uploadingImages}
                          onChange={(e) => setImageUrl(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddImageUrl();
                            }
                          }}
                        />
                        <Button type="button" variant="outline" onClick={handleAddImageUrl} disabled={!imageUrl.trim() || uploadingImages}>
                          <Plus size={14} /> Add
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Status Banner */}
                  {uploadStatus === "uploading" && (
                    <div className="flex items-center gap-2 rounded bg-accent/10 border border-accent/20 p-3 text-xs text-accent font-medium">
                      <Loader2 className="animate-spin shrink-0" size={15} />
                      <span>{uploadProgress || "Uploading images to persistent storage..."}</span>
                    </div>
                  )}
                  {uploadStatus === "success" && (
                    <div className="flex items-center gap-2 rounded bg-emerald-500/10 border border-emerald-500/20 p-3 text-xs text-emerald-600 font-medium">
                      <CheckCircle className="shrink-0" size={15} />
                      <span>{uploadProgress || "✓ Upload completed successfully!"}</span>
                    </div>
                  )}
                  {uploadStatus === "error" && (
                    <div className="flex items-center gap-2 rounded bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600 font-medium">
                      <AlertCircle className="shrink-0" size={15} />
                      <span>{uploadErrorMsg || "Upload failed. Please try again."}</span>
                    </div>
                  )}

                  {/* Photos Preview Grid */}
                  {imageFiles.length > 0 && (
                    <div className="mt-2 pt-3 border-t border-line/60">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-xs font-semibold text-muted">
                          Photos Gallery ({imageFiles.length}) — First image is the primary cover
                        </span>
                        <button type="button" onClick={handleClearImages} className="text-xs text-red-600 hover:underline">
                          Clear All
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-4">
                        {imageFiles.map((src, index) => (
                          <div key={`${src}-${index}`} className="group relative w-24 aspect-[3/4] border border-line overflow-hidden rounded bg-neutral-100 shadow-sm">
                            <Image
                              src={src}
                              alt={`Product image ${index + 1}`}
                              fill
                              unoptimized={src.startsWith("http")}
                              className="object-cover"
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                              }}
                            />
                            {index === 0 ? (
                              <span className="absolute top-1 left-1 bg-accent text-white text-[9px] font-semibold px-1.5 py-0.5 rounded shadow">
                                Main Cover
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryImage(index)}
                                className="opacity-0 group-hover:opacity-100 absolute top-1 left-1 bg-background/90 hover:bg-foreground hover:text-background text-[9px] font-semibold px-1.5 py-0.5 rounded shadow transition flex items-center gap-0.5"
                                title="Set as primary image"
                              >
                                <Star size={9} /> Set Main
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(index)}
                              className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 bg-red-600 text-white rounded-full p-1 shadow hover:bg-red-700 transition"
                              title="Remove image"
                              aria-label="Remove image"
                            >
                              <X size={11} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-3 mt-4">
                  <Button type="button" variant="outline" onClick={() => { setShowForm(false); resetForm(); }}>Cancel</Button>
                  <Button type="submit" disabled={savingProduct || uploadingImages}>
                    {savingProduct ? "Saving product..." : uploadingImages ? "Uploading images..." : editMode ? "Apply Changes" : "Publish Suit"}
                  </Button>
                </div>
              </form>
            </div>
          ) : activeTab === "dashboard" ? (
            /* Dashboard Overview */
            <div>
              <h2 className="font-serif text-4xl mb-2">Dashboard Overview</h2>
              <p className="text-sm text-muted mb-8">Welcome back! Here&apos;s what&apos;s happening with your store today.</p>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4 mb-8">
                <div className="border border-line rounded p-6 bg-background/50">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded bg-accent/10 text-accent flex items-center justify-center">
                      <Wallet size={18} />
                    </div>
                    <span className="text-xs uppercase tracking-wider text-muted font-semibold">Total Sales</span>
                  </div>
                  <p className="font-serif text-3xl">{formatPrice(orders.reduce((sum, o) => sum + o.total, 0))}</p>
                  <p className="text-xs text-muted mt-2">Across all COD orders</p>
                </div>

                <div className="border border-line rounded p-6 bg-background/50">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded bg-accent/10 text-accent flex items-center justify-center">
                      <LayoutDashboard size={18} />
                    </div>
                    <span className="text-xs uppercase tracking-wider text-muted font-semibold">Total Orders</span>
                  </div>
                  <p className="font-serif text-3xl">{orders.length}</p>
                  <p className="text-xs text-muted mt-2">
                    {orders.filter((o) => o.status === "Processing").length} pending, {orders.filter((o) => o.status === "Shipped").length} shipped
                  </p>
                </div>

                <div className="border border-line rounded p-6 bg-background/50">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded bg-accent/10 text-accent flex items-center justify-center">
                      <Package size={18} />
                    </div>
                    <span className="text-xs uppercase tracking-wider text-muted font-semibold">Active Products</span>
                  </div>
                  <p className="font-serif text-3xl">{products.length}</p>
                  <p className="text-xs text-muted mt-2">{products.filter((p) => p.stock > 0).length} currently in stock</p>
                </div>

                <div className="border border-line rounded p-6 bg-background/50">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded bg-accent/10 text-accent flex items-center justify-center">
                      <Users size={18} />
                    </div>
                    <span className="text-xs uppercase tracking-wider text-muted font-semibold">Total Customers</span>
                  </div>
                  <p className="font-serif text-3xl">{users.length}</p>
                  <p className="text-xs text-muted mt-2">
                    {users.filter((u) => u.createdAt && Date.now() - new Date(u.createdAt).getTime() < 7 * 24 * 60 * 60 * 1000).length} new this week
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between mb-4">
                <h3 className="tracked-luxury text-xs text-accent font-semibold flex items-center gap-2">
                  <TrendingUp size={14} /> Recent Orders
                </h3>
                <button
                  onClick={() => setActiveTab("orders")}
                  className="text-xs text-accent underline"
                >
                  View all orders
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                      <th className="py-4 font-medium">Order ID</th>
                      <th className="py-4 font-medium">Customer</th>
                      <th className="py-4 font-medium">Date</th>
                      <th className="py-4 font-medium">Total</th>
                      <th className="py-4 font-medium">Status</th>
                      <th className="py-4 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 5).map((o) => (
                      <tr key={o.id} className="border-b border-line/60 hover:bg-neutral-50 dark:hover:bg-neutral-900/40 transition">
                        <td className="py-4">
                          <button
                            onClick={() => setSelectedOrderDetails(o)}
                            className="font-semibold text-accent hover:underline text-left block"
                            title="Click to view full order details"
                          >
                            #{o.id}
                          </button>
                          <span className="text-[10px] text-muted block">{(o.items || []).length} {(o.items || []).length === 1 ? "suit" : "suits"}</span>
                        </td>
                        <td className="py-4">
                          <div className="text-sm font-medium">{o.name}</div>
                          <div className="text-xs text-muted max-w-[180px] truncate">{o.email || "Email not provided"}</div>
                        </td>
                        <td className="py-4 text-sm text-muted">{o.date}</td>
                        <td className="py-4 text-sm font-semibold">{formatPrice(o.total)}</td>
                        <td className="py-4">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded border ${
                            o.status === "Delivered"
                              ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-200"
                              : o.status === "Cancelled"
                              ? "bg-red-50 text-red-700 border-red-200"
                              : o.status === "Shipped"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : "bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-300 border-yellow-200"
                          }`}>
                            {o.status}
                          </span>
                        </td>
                        <td className="py-4 text-right">
                          <button
                            onClick={() => setSelectedOrderDetails(o)}
                            className="p-1.5 border border-line rounded hover:bg-foreground hover:text-background transition"
                            title="View order details"
                          >
                            <Eye size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {orders.length === 0 && (
                  <p className="text-center text-muted py-12">No orders have been placed yet.</p>
                )}
              </div>
            </div>
          ) : activeTab === "products" ? (
            /* Products List View */
            <div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h2 className="font-serif text-4xl">All Published Suits ({filteredProducts.length})</h2>
                <div className="relative max-w-xs flex-1">
                  <Search className="absolute left-3 top-3.5 text-muted" size={16} />
                  <Input placeholder="Search catalog..." className="pl-10" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                </div>
              </div>
              {productsLoading && <p className="mb-4 text-sm text-muted">Loading products from database...</p>}

              {/* Products Bulk Selection Action Bar */}
              {selectedProductIds.length > 0 && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg border border-accent/30 bg-accent/10 dark:bg-accent/15 backdrop-blur-sm transition-all animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-accent text-white text-xs font-bold">
                      {selectedProductIds.length}
                    </span>
                    <span className="text-sm font-medium">
                      {selectedProductIds.length} suit{selectedProductIds.length > 1 ? "s" : ""} selected
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedProductIds([])}
                      className="text-xs text-muted hover:text-foreground underline underline-offset-2 transition"
                    >
                      Clear selection
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedProductIds.length === 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const single = products.find((p) => p.id === selectedProductIds[0]);
                          if (single) handleEditClick(single);
                        }}
                        disabled={isBulkProcessing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line rounded bg-background hover:bg-neutral-100 dark:hover:bg-neutral-800 transition disabled:opacity-50"
                      >
                        <Edit size={13} />
                        Edit Product
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleBulkStatusChange("published")}
                      disabled={isBulkProcessing}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded bg-emerald-50/80 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition disabled:opacity-50"
                      title="Set all selected to Published"
                    >
                      Set Published
                    </button>

                    <button
                      type="button"
                      onClick={() => handleBulkStatusChange("draft")}
                      disabled={isBulkProcessing}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 rounded bg-amber-50/80 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition disabled:opacity-50"
                      title="Move all selected to Draft"
                    >
                      Set Draft
                    </button>

                    <button
                      type="button"
                      onClick={handleBulkDelete}
                      disabled={isBulkProcessing}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 rounded bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-900/60 transition disabled:opacity-50"
                    >
                      {isBulkProcessing ? (
                        <>
                          <Loader2 size={13} className="animate-spin" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <Trash2 size={13} />
                          Delete Selected ({selectedProductIds.length})
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                      <th className="py-4 pl-3 pr-2 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all filtered products"
                          checked={allFilteredSelected}
                          ref={(el) => {
                            if (el) el.indeterminate = someFilteredSelected;
                          }}
                          onChange={handleSelectAllToggle}
                          className="h-4 w-4 rounded border-line text-accent focus:ring-accent accent-accent cursor-pointer"
                        />
                      </th>
                      <th className="py-4 font-medium">Image</th>
                      <th className="py-4 font-medium">Name</th>
                      <th className="py-4 font-medium">Category</th>
                      <th className="py-4 font-medium">Price</th>
                      <th className="py-4 font-medium">Stock</th>
                      <th className="py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p) => {
                      const isSelected = selectedProductIds.includes(p.id);
                      return (
                        <tr
                          key={p.id}
                          className={`border-b border-line/60 transition ${
                            isSelected
                              ? "bg-accent/10 dark:bg-accent/15"
                              : "hover:bg-neutral-50 dark:hover:bg-neutral-900/40"
                          }`}
                        >
                          <td className="py-4 pl-3 pr-2 w-10">
                            <input
                              type="checkbox"
                              aria-label={`Select product ${p.name}`}
                              checked={isSelected}
                              onChange={() => handleSelectProduct(p.id)}
                              className="h-4 w-4 rounded border-line text-accent focus:ring-accent accent-accent cursor-pointer"
                            />
                          </td>
                          <td className="py-4">
                            <div className="relative w-12 aspect-[3/4] border border-line/50 overflow-hidden bg-neutral-100 rounded">
                              {p.images && p.images[0] ? (
                                <Image
                                  src={p.images[0]}
                                  alt={p.name}
                                  fill
                                  unoptimized={p.images[0].startsWith("http")}
                                  className="object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[9px] text-muted">No Image</div>
                              )}
                            </div>
                          </td>
                          <td className="py-4 font-medium max-w-[200px] truncate">{p.name}</td>
                          <td className="py-4 text-xs text-muted">{p.category}</td>
                          <td className="py-4 text-sm font-semibold">{formatPrice(p.price)}</td>
                          <td className="py-4 text-sm">{p.stock} pcs</td>
                          <td className="py-4 text-right">
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => handleEditClick(p)}
                                className="p-2 border border-line rounded hover:bg-foreground hover:text-background transition"
                                title="Edit product"
                              >
                                <Edit size={14} />
                              </button>
                              <button
                                onClick={() => handleDeleteClick(p.id)}
                                className="p-2 border border-red-200 text-red-600 rounded hover:bg-red-50 transition"
                                title="Delete product"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {filteredProducts.length === 0 && (
                  <p className="text-center text-muted py-12">No creations matched your search criteria.</p>
                )}
              </div>
            </div>
          ) : activeTab === "slider" ? (
            /* Home Hero Slider Management View */
            <HomeSliderManager products={products} onToast={showToast} />
          ) : activeTab === "orders" ? (
            /* Orders Management View */
            <div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-serif text-4xl">Customer COD Orders ({orders.length})</h2>
                  <p className="text-xs text-muted mt-1">Review complete customer and purchased suit details (colours, sizes, prices, & quantities)</p>
                </div>
              </div>
              
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                      <th className="py-4 font-medium">Order ID</th>
                      <th className="py-4 font-medium">Customer & Address</th>
                      <th className="py-4 font-medium">Date</th>
                      <th className="py-4 font-medium">Payment</th>
                      <th className="py-4 font-medium">Total</th>
                      <th className="py-4 font-medium">Status</th>
                      <th className="py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => {
                      const itemCount = (o.items || []).length;
                      return (
                        <tr key={o.id} className="border-b border-line/60 hover:bg-neutral-50 dark:hover:bg-neutral-900/40 transition">
                          <td className="py-4">
                            <button
                              onClick={() => setSelectedOrderDetails(o)}
                              className="font-semibold text-accent hover:underline text-left block"
                              title="Click to view complete order details"
                            >
                              #{o.id}
                            </button>
                            <span className="text-[11px] text-muted block mt-0.5">
                              {itemCount} {itemCount === 1 ? "suit" : "suits"}
                            </span>
                          </td>
                          <td className="py-4">
                            <div className="text-sm font-medium">{o.name}</div>
                            <div className="text-xs text-muted max-w-[200px] truncate">{o.email || "Email not provided"}</div>
                            <div className="text-xs text-muted max-w-[200px] truncate">{o.address}, {o.city}</div>
                            <div className="text-xs text-muted">{o.phone}</div>
                          </td>
                          <td className="py-4 text-sm text-muted">{o.date}</td>
                          <td className="py-4 text-xs">
                            <span className="px-2 py-0.5 rounded bg-panel border border-line text-[11px] font-medium">
                              COD
                            </span>
                          </td>
                          <td className="py-4 text-sm font-semibold">{formatPrice(o.total)}</td>
                          <td className="py-4">
                            <select 
                              value={o.status}
                              onChange={(e) => handleOrderStatusChange(o.id, e.target.value)}
                              className="bg-yellow-50 dark:bg-yellow-950/20 border border-yellow-200 text-yellow-700 dark:text-yellow-400 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded outline-none cursor-pointer"
                            >
                              <option value="Processing">Processing</option>
                              <option value="Shipped">Shipped</option>
                              <option value="Delivered">Delivered</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                          <td className="py-4 text-right">
                            <div className="flex justify-end items-center gap-2">
                              <button
                                onClick={() => setSelectedOrderDetails(o)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-line rounded hover:bg-foreground hover:text-background transition text-xs font-medium"
                                title="View complete order and product details"
                              >
                                <Eye size={13} />
                                <span>Details</span>
                              </button>
                              <button
                                onClick={() => handleDeleteOrderClick(o.id)}
                                className="p-2 border border-red-200 text-red-600 rounded hover:bg-red-50 transition"
                                title="Delete order"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                {orders.length === 0 && (
                  <p className="text-center text-muted py-12">No orders have been placed yet.</p>
                )}
              </div>
            </div>
          ) : activeTab === "mail" ? (
            /* Outgoing Order Emails View */
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-4">
                <div>
                  <h2 className="font-serif text-3xl md:text-4xl">Order Emails & Mail Logs</h2>
                  <p className="text-xs md:text-sm text-muted mt-1">
                    Inspect, trace, and resend customer order confirmations, status updates, and admin notifications.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    onClick={() => fetchMailLogs(mailPage, mailSearch, mailStatusFilter, mailTypeFilter)}
                    disabled={mailLoading}
                    className="flex items-center gap-2 text-xs px-3 py-2"
                  >
                    <RefreshCw size={13} className={mailLoading ? "animate-spin" : ""} />
                    <span>{mailLoading ? "Refreshing..." : "Refresh Logs"}</span>
                  </Button>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                <div className="border border-line rounded-lg p-4 bg-background/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-wider text-muted font-semibold">Total Logs</span>
                    <Mail size={15} className="text-accent" />
                  </div>
                  <p className="font-serif text-2xl font-bold">{mailStats.total}</p>
                  <p className="text-[11px] text-muted mt-1">Recorded outbound emails</p>
                </div>

                <div className="border border-emerald-500/20 rounded-lg p-4 bg-emerald-50/20 dark:bg-emerald-950/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-semibold">Sent / Delivered</span>
                    <CheckCircle size={15} className="text-emerald-500" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-emerald-700 dark:text-emerald-300">{mailStats.sent}</p>
                  <p className="text-[11px] text-muted mt-1">Delivered via SMTP</p>
                </div>

                <div className="border border-red-500/20 rounded-lg p-4 bg-red-50/20 dark:bg-red-950/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-wider text-red-600 dark:text-red-400 font-semibold">Failed</span>
                    <AlertCircle size={15} className="text-red-500" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-red-700 dark:text-red-300">{mailStats.failed}</p>
                  <p className="text-[11px] text-muted mt-1">Require investigation or resend</p>
                </div>

                <div className="border border-yellow-500/20 rounded-lg p-4 bg-yellow-50/20 dark:bg-yellow-950/10">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] uppercase tracking-wider text-yellow-600 dark:text-yellow-400 font-semibold">Pending</span>
                    <Clock size={15} className="text-yellow-500" />
                  </div>
                  <p className="font-serif text-2xl font-bold text-yellow-700 dark:text-yellow-300">{mailStats.pending}</p>
                  <p className="text-[11px] text-muted mt-1">In progress or queued</p>
                </div>
              </div>

              {/* Filters Bar */}
              <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between bg-panel/30 p-3 rounded-lg border border-line">
                <div className="flex-1 relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                  <Input
                    placeholder="Search by Order ID or Recipient email..."
                    value={mailSearch}
                    onChange={(e) => setMailSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setMailPage(1);
                        fetchMailLogs(1, mailSearch, mailStatusFilter, mailTypeFilter);
                      }
                    }}
                    className="pl-9 text-xs h-9"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={mailTypeFilter}
                    onChange={(e) => {
                      setMailTypeFilter(e.target.value);
                      setMailPage(1);
                      fetchMailLogs(1, mailSearch, mailStatusFilter, e.target.value);
                    }}
                    className="bg-background border border-line rounded px-3 py-1.5 text-xs outline-none cursor-pointer h-9 text-foreground"
                  >
                    <option value="all">All Email Types</option>
                    <option value="customer_order_confirmation">Customer Confirmation</option>
                    <option value="admin_order_notification">Admin Order Alert</option>
                    <option value="order_status_update">Status Update</option>
                    <option value="support_request">Support Inquiry</option>
                  </select>

                  <select
                    value={mailStatusFilter}
                    onChange={(e) => {
                      setMailStatusFilter(e.target.value);
                      setMailPage(1);
                      fetchMailLogs(1, mailSearch, e.target.value, mailTypeFilter);
                    }}
                    className="bg-background border border-line rounded px-3 py-1.5 text-xs outline-none cursor-pointer h-9 text-foreground"
                  >
                    <option value="all">All Statuses</option>
                    <option value="Sent">Sent (Success)</option>
                    <option value="Failed">Failed</option>
                    <option value="Pending">Pending</option>
                  </select>

                  <Button
                    variant="outline"
                    onClick={() => {
                      setMailPage(1);
                      fetchMailLogs(1, mailSearch, mailStatusFilter, mailTypeFilter);
                    }}
                    className="text-xs px-3 h-9"
                  >
                    Filter
                  </Button>

                  {(mailSearch || mailStatusFilter !== "all" || mailTypeFilter !== "all") && (
                    <Button
                      variant="ghost"
                      onClick={() => {
                        setMailSearch("");
                        setMailStatusFilter("all");
                        setMailTypeFilter("all");
                        setMailPage(1);
                        fetchMailLogs(1, "", "all", "all");
                      }}
                      className="text-xs px-2 h-9 text-muted hover:text-foreground"
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </div>

              {/* Mail History Table */}
              <div className="overflow-x-auto rounded-lg border border-line bg-background/50">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-line bg-panel/40 text-[11px] uppercase tracking-wider text-muted">
                      <th className="py-3 px-4 font-medium">Order ID</th>
                      <th className="py-3 px-4 font-medium">Customer & Recipient</th>
                      <th className="py-3 px-4 font-medium">Type & Subject</th>
                      <th className="py-3 px-4 font-medium">Date & Time</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mailLoading && mailLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-muted">
                          <Loader2 size={24} className="animate-spin mx-auto mb-2 text-accent" />
                          <span>Loading email history logs...</span>
                        </td>
                      </tr>
                    ) : mailLogs.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-muted">
                          <Mail size={28} className="mx-auto mb-2 opacity-30" />
                          <p className="font-medium text-sm">No email logs found</p>
                          <p className="text-xs text-muted mt-1">
                            {mailSearch || mailStatusFilter !== "all" || mailTypeFilter !== "all"
                              ? "Try adjusting your search criteria or clearing filters."
                              : "New order confirmations and alerts will be logged here automatically."}
                          </p>
                        </td>
                      </tr>
                    ) : (
                      mailLogs.map((log) => {
                        const isSent = log.status === "Sent";
                        const isFailed = log.status === "Failed";
                        const isPending = log.status === "Pending";
                        const isResending = resendingLogId === log.id;

                        return (
                          <tr
                            key={log.id}
                            className="border-b border-line/60 hover:bg-neutral-50/70 dark:hover:bg-neutral-900/40 transition"
                          >
                            <td className="py-3.5 px-4">
                              {log.orderId ? (
                                <div>
                                  <button
                                    onClick={() => {
                                      const matchedOrder = orders.find((o) => o.id === log.orderId);
                                      if (matchedOrder) {
                                        setSelectedOrderDetails(matchedOrder);
                                      } else {
                                        setSelectedMailDetails(log);
                                      }
                                    }}
                                    className="font-semibold text-accent hover:underline text-left"
                                    title="View order details"
                                  >
                                    #{log.orderId}
                                  </button>
                                </div>
                              ) : (
                                <span className="text-muted italic">System / Direct</span>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-foreground">
                                {log.customerName || "Customer"}
                              </div>
                              <div className="text-muted text-[11px] truncate max-w-[220px]" title={log.recipient}>
                                {log.recipient}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-panel border border-line text-muted mb-1">
                                {formatEmailTypeLabel(log.emailType)}
                              </span>
                              <div className="font-medium text-foreground truncate max-w-[260px]" title={log.subject}>
                                {log.subject}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap text-muted text-[11px]">
                              {log.createdAt
                                ? new Date(log.createdAt).toLocaleString(undefined, {
                                    dateStyle: "short",
                                    timeStyle: "short"
                                  })
                                : "—"}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex flex-col gap-1 items-start">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                                    isSent
                                      ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-200"
                                      : isFailed
                                      ? "bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 border-red-200"
                                      : isPending
                                      ? "bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-300 border-yellow-200"
                                      : "bg-neutral-100 dark:bg-neutral-800 text-muted border-line"
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isSent ? "bg-emerald-500" : isFailed ? "bg-red-500" : isPending ? "bg-yellow-500" : "bg-neutral-400"
                                    }`}
                                  />
                                  {log.status}
                                </span>
                                {log.attempts > 1 && (
                                  <span className="text-[10px] text-muted">
                                    {log.attempts} attempts
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex justify-end items-center gap-2">
                                <button
                                  onClick={() => setSelectedMailDetails(log)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-line rounded hover:bg-foreground hover:text-background transition text-[11px] font-medium"
                                  title="View full email log details"
                                >
                                  <Eye size={12} />
                                  <span>Details</span>
                                </button>
                                <button
                                  onClick={() => handleResendEmail(log)}
                                  disabled={isResending}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 border border-accent/40 text-accent rounded hover:bg-accent hover:text-background transition text-[11px] font-medium disabled:opacity-50"
                                  title="Resend this email"
                                >
                                  {isResending ? (
                                    <Loader2 size={12} className="animate-spin" />
                                  ) : (
                                    <RotateCcw size={12} />
                                  )}
                                  <span>{isResending ? "Sending..." : "Resend"}</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {mailTotalPages > 1 && (
                <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-muted">
                  <span>
                    Showing {mailLogs.length} of {mailTotalCount} logs (Page {mailPage} of {mailTotalPages})
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        const newPage = Math.max(1, mailPage - 1);
                        setMailPage(newPage);
                        fetchMailLogs(newPage, mailSearch, mailStatusFilter, mailTypeFilter);
                      }}
                      disabled={mailPage <= 1 || mailLoading}
                      className="text-xs px-3 py-1.5"
                    >
                      Previous
                    </Button>
                    <span className="px-2 font-medium text-foreground">
                      {mailPage} / {mailTotalPages}
                    </span>
                    <Button
                      variant="outline"
                      onClick={() => {
                        const newPage = Math.min(mailTotalPages, mailPage + 1);
                        setMailPage(newPage);
                        fetchMailLogs(newPage, mailSearch, mailStatusFilter, mailTypeFilter);
                      }}
                      disabled={mailPage >= mailTotalPages || mailLoading}
                      className="text-xs px-3 py-1.5"
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === "users" ? (
            /* Registered Users View */
            <div>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <h2 className="font-serif text-4xl">Registered Users ({users.length})</h2>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs uppercase tracking-wider text-muted">
                      <th className="py-4 font-medium">Name</th>
                      <th className="py-4 font-medium">Email</th>
                      <th className="py-4 font-medium">Role</th>
                      <th className="py-4 font-medium">Verification</th>
                      <th className="py-4 font-medium">Phone</th>
                      <th className="py-4 font-medium">City</th>
                      <th className="py-4 font-medium">Joined</th>
                      <th className="py-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-line/60 hover:bg-neutral-50 dark:hover:bg-neutral-900/40 transition">
                        <td className="py-4 font-medium">{u.name}</td>
                        <td className="py-4 text-sm text-muted">{u.email}</td>
                        <td className="py-4">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${
                            u.role === "admin"
                              ? "bg-purple-50 dark:bg-purple-950/20 text-purple-700 dark:text-purple-300 border border-purple-200"
                              : "bg-neutral-100 dark:bg-neutral-900 text-muted border border-line"
                          }`}>
                            {u.role}
                          </span>
                        </td>
                        <td className="py-4">
                          {u.emailVerified ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200">
                              Verified
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-300 border border-yellow-200">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-4 text-sm text-muted">{u.phone || "—"}</td>
                        <td className="py-4 text-sm text-muted">{u.city || "—"}</td>
                        <td className="py-4 text-sm text-muted">
                          {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—"}
                        </td>
                        <td className="py-4 text-right">
                          {u.role !== "admin" && (
                            <button
                              onClick={() => handleDeleteUserClick(u.id, u.name)}
                              className="p-2 border border-red-200 text-red-600 rounded hover:bg-red-50 transition inline-block"
                              title="Delete user"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {users.length === 0 && (
                  <p className="text-center text-muted py-12">No users have registered yet.</p>
                )}
              </div>
            </div>
          ) : (
            /* Privacy & Security View */
            <div className="space-y-8">
              <div>
                <h2 className="font-serif text-4xl mb-2">Privacy & Admin Security</h2>
                <p className="text-sm text-muted">Manage your administrator account security, password, and database encryption status.</p>
              </div>

              {secMsg.text && (
                <div className={`p-4 rounded text-sm ${secMsg.error ? "bg-red-50 text-red-700 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>
                  {secMsg.text}
                </div>
              )}

              {/* Admin Profile Info Card */}
              <div className="border border-line rounded p-6 bg-background/50 space-y-4">
                <h3 className="tracked-luxury text-xs text-accent font-semibold flex items-center gap-2">
                  <Shield size={16} /> Admin Account Info
                </h3>
                <div className="grid gap-4 sm:grid-cols-2 text-sm">
                  <div>
                    <span className="text-xs text-muted block">Administrator Name</span>
                    <span className="font-semibold text-foreground">{adminProfile?.name || user?.name || "—"}</span>
                  </div>
                  <div>
                    <span className="text-xs text-muted block">Admin Email (used for login)</span>
                    <span className="font-semibold text-foreground">{adminProfile?.email || user?.email || "—"}</span>
                  </div>
                </div>
              </div>

              {/* Password Change Form */}
              <div className="border border-line rounded p-6 bg-background/50 space-y-4">
                <h3 className="tracked-luxury text-xs text-accent font-semibold flex items-center gap-2">
                  <Key size={16} /> Update Admin Password
                </h3>
                <form onSubmit={handleAdminPasswordChange} className="grid gap-4 max-w-md">
                  <label className="block text-sm">
                    Current Password *
                    <Input 
                      type="password"
                      className="mt-2"
                      value={adminCurrentPass}
                      onChange={(e) => setAdminCurrentPass(e.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    New Password *
                    <Input 
                      type="password"
                      className="mt-2"
                      value={adminNewPass}
                      onChange={(e) => setAdminNewPass(e.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Confirm New Password *
                    <Input 
                      type="password"
                      className="mt-2"
                      value={adminConfirmPass}
                      onChange={(e) => setAdminConfirmPass(e.target.value)}
                      required
                    />
                  </label>
                  <Button type="submit" className="mt-2">Update Admin Password</Button>
                </form>
              </div>

              {/* System Security Status */}
              <div className="border border-line rounded p-6 bg-background/50 space-y-4">
                <h3 className="tracked-luxury text-xs text-accent font-semibold flex items-center gap-2">
                  <Server size={16} /> Security & System Integrity
                </h3>
                <div className="grid gap-4 sm:grid-cols-3 text-xs">
                  <div className="p-4 border border-line rounded bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300">
                    <span className="font-bold block mb-1">✔ Hostinger MySQL DB</span>
                    <span>Encrypted Connection SSL/TLS Active</span>
                  </div>
                  <div className="p-4 border border-line rounded bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300">
                    <span className="font-bold block mb-1">✔ Hostinger SMTP</span>
                    <span>Secure Email Notifications Configured</span>
                  </div>
                  <div className="p-4 border border-line rounded bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300">
                    <span className="font-bold block mb-1">✔ Password Hashing</span>
                    <span>Bcrypt Salt Round 12 Active</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Complete Order & Product Details Modal */}
      {selectedOrderDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-background rounded-xl border border-line shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between p-6 border-b border-line bg-panel/30">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-serif text-2xl font-bold text-accent">Order #{selectedOrderDetails.id}</span>
                  <button
                    onClick={() => copyToClipboard(selectedOrderDetails.id, "order-id")}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border border-line text-muted hover:text-foreground transition"
                    title="Copy Order ID"
                  >
                    {copyFeedback === "order-id" ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                    <span>{copyFeedback === "order-id" ? "Copied" : "Copy"}</span>
                  </button>
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                    selectedOrderDetails.status === "Delivered"
                      ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-200"
                      : selectedOrderDetails.status === "Cancelled"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : selectedOrderDetails.status === "Shipped"
                      ? "bg-blue-50 text-blue-700 border-blue-200"
                      : "bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-300 border-yellow-200"
                  }`}>
                    {selectedOrderDetails.status}
                  </span>
                </div>
                <p className="text-xs text-muted flex items-center gap-2">
                  <Calendar size={13} />
                  <span>Placed on {selectedOrderDetails.date || "Date not recorded"}</span>
                  <span>·</span>
                  <CreditCard size={13} />
                  <span>Cash on Delivery (COD)</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="p-2 border border-line rounded text-muted hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  title="Print invoice / order receipt"
                >
                  <Printer size={16} />
                </button>
                <button
                  onClick={() => setSelectedOrderDetails(null)}
                  className="p-2 border border-line rounded text-muted hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  title="Close details"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Scrollable Content */}
            <div className="overflow-y-auto p-6 space-y-6">
              {/* Customer & Shipping + Financials 2-column cards */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Customer & Shipping Destination */}
                <div className="p-4 rounded-lg border border-line/70 bg-panel/20 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent border-b border-line/50 pb-2">
                    <MapPin size={14} />
                    <span>Customer & Shipping Details</span>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div>
                      <span className="text-muted block text-[11px]">Customer Name</span>
                      <span className="font-semibold text-sm text-foreground">{selectedOrderDetails.name}</span>
                    </div>
                    <div>
                      <span className="text-muted block text-[11px]">Email Address</span>
                      {selectedOrderDetails.email ? (
                        <a href={`mailto:${selectedOrderDetails.email}`} className="text-accent underline font-medium hover:opacity-80">
                          {selectedOrderDetails.email}
                        </a>
                      ) : (
                        <span className="text-muted italic">Not provided</span>
                      )}
                    </div>
                    <div>
                      <span className="text-muted block text-[11px]">Contact Phone</span>
                      <div className="flex items-center gap-2">
                        <a href={`tel:${selectedOrderDetails.phone}`} className="font-medium hover:underline text-foreground">
                          {selectedOrderDetails.phone}
                        </a>
                        <button
                          onClick={() => copyToClipboard(selectedOrderDetails.phone, "phone")}
                          className="text-[10px] text-muted hover:text-foreground"
                          title="Copy phone"
                        >
                          {copyFeedback === "phone" ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <span className="text-muted block text-[11px]">Delivery Address</span>
                      <p className="font-medium text-foreground leading-relaxed">
                        {selectedOrderDetails.address}, {selectedOrderDetails.city}
                        {selectedOrderDetails.zip ? `, Postal Code: ${selectedOrderDetails.zip}` : ""}
                        <br />
                        <span className="text-muted text-[11px]">Pakistan (Domestic Courier Delivery)</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Financials & Order Status Control */}
                <div className="p-4 rounded-lg border border-line/70 bg-panel/20 space-y-3 flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent border-b border-line/50 pb-2">
                      <CreditCard size={14} />
                      <span>Payment & Financial Summary</span>
                    </div>
                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between items-center text-muted">
                        <span>Items Subtotal:</span>
                        <span className="font-medium text-foreground">
                          {formatPrice(
                            (selectedOrderDetails.items || []).length > 0
                              ? (selectedOrderDetails.items || []).reduce(
                                  (acc: number, i: Line) => acc + (i.unitPrice ?? i.price ?? 0) * (i.qty || i.quantity || 1),
                                  0
                                )
                              : selectedOrderDetails.total
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-muted">
                        <span>Delivery Charges:</span>
                        <span className="font-medium text-emerald-600 dark:text-emerald-400">FREE</span>
                      </div>
                      {selectedOrderDetails.couponCode && (
                        <div className="flex justify-between items-center text-muted">
                          <span>Coupon Applied ({selectedOrderDetails.couponCode}):</span>
                          <span className="font-medium text-accent">
                            {selectedOrderDetails.discount ? `- ${formatPrice(selectedOrderDetails.discount)}` : "Applied"}
                          </span>
                        </div>
                      )}
                      <div className="pt-2 border-t border-line/60 flex justify-between items-baseline">
                        <span className="font-semibold text-sm">Grand Total:</span>
                        <span className="font-serif text-2xl font-bold text-accent">
                          {formatPrice(selectedOrderDetails.total)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status Updater inside modal */}
                  <div className="pt-3 border-t border-line/50">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-muted mb-1.5">
                      Change Fulfillment Status
                    </label>
                    <select
                      value={selectedOrderDetails.status}
                      onChange={async (e) => {
                        const newStatus = e.target.value;
                        await handleOrderStatusChange(selectedOrderDetails.id, newStatus);
                        setSelectedOrderDetails((prev: Order | null) => (prev ? { ...prev, status: newStatus } : null));
                      }}
                      className="w-full bg-background border border-line rounded px-3 py-2 text-xs font-medium cursor-pointer"
                    >
                      <option value="Processing">Processing (Under Preparation)</option>
                      <option value="Shipped">Shipped (Dispatched via Courier)</option>
                      <option value="Delivered">Delivered (Completed)</option>
                      <option value="Cancelled">Cancelled (Order Voided)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Ordered Products Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <h3 className="font-serif text-lg font-semibold flex items-center gap-2">
                    <Package size={18} className="text-accent" />
                    <span>Purchased Items ({(selectedOrderDetails.items || []).length})</span>
                  </h3>
                  <span className="text-xs text-muted">Historical snapshot at time of checkout</span>
                </div>

                {(!selectedOrderDetails.items || selectedOrderDetails.items.length === 0) ? (
                  <div className="p-8 text-center border border-dashed border-line rounded-lg text-muted text-xs">
                    <AlertCircle size={28} className="mx-auto mb-2 opacity-50" />
                    <p className="font-medium text-sm">Product item details not recorded</p>
                    <p className="mt-1">This order record was created without item-level line entries. Customer and billing details are preserved above.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedOrderDetails.items.map((item: Line, idx: number) => {
                      const matchedProduct = products.find(
                        (p) => p.id === item.id || p.id === item.productId || p.slug === item.id || p.slug === item.productId
                      );
                      const displayImg = item.image || (matchedProduct?.images && matchedProduct.images[0]) || "/images/hero_lawn.png";
                      const displayName = item.productName || item.name || matchedProduct?.name || `Purchased Suit #${idx + 1}`;
                      const displaySku = item.sku || matchedProduct?.sku || "Not recorded";
                      const unitPrice = item.unitPrice ?? item.price ?? matchedProduct?.price ?? 0;
                      const qty = item.qty || item.quantity || 1;
                      const lineTotal = item.lineTotal || unitPrice * qty;

                      return (
                        <div
                          key={`${item.id || item.productId || idx}-${idx}`}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-lg border border-line/70 bg-panel/30 hover:border-line transition"
                        >
                          <div className="flex items-center gap-4">
                            <div className="relative w-16 aspect-[3/4] rounded border border-line/50 overflow-hidden bg-neutral-100 dark:bg-neutral-900 flex-shrink-0">
                              <Image
                                src={displayImg}
                                alt={displayName}
                                fill
                                unoptimized={displayImg.startsWith("http")}
                                className="object-cover"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src = "/images/hero_lawn.png";
                                }}
                              />
                            </div>
                            <div className="space-y-1">
                              <h4 className="font-medium text-sm text-foreground">{displayName}</h4>
                              <p className="text-[11px] text-muted">
                                <span>SKU: {displaySku}</span>
                                <span className="mx-1.5">·</span>
                                <span>ID: {item.productId || item.id || "N/A"}</span>
                              </p>
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-background border border-line">
                                  Size: <b className="ml-1 text-foreground">{item.size || "Standard / Unstitched"}</b>
                                </span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-background border border-line">
                                  Colour: <b className="ml-1 text-foreground">{item.color || "As Shown"}</b>
                                </span>
                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-accent/15 text-accent border border-accent/20">
                                  Qty: {qty}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right sm:border-l sm:border-line sm:pl-6 flex sm:flex-col justify-between sm:justify-center items-end flex-shrink-0">
                            <div>
                              <p className="text-xs text-muted">
                                {formatPrice(unitPrice)} × {qty}
                              </p>
                              <p className="font-serif text-lg font-bold text-accent">
                                {formatPrice(lineTotal)}
                              </p>
                            </div>
                            {matchedProduct?.slug && (
                              <Link
                                href={`/product/${matchedProduct.slug}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-[11px] text-accent underline mt-1.5 hover:opacity-80"
                              >
                                <span>View Suit</span>
                                <ExternalLink size={10} />
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-line bg-panel/30 flex justify-between items-center">
              <span className="text-xs text-muted">Sawera Collection Admin Portal</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  onClick={() => window.print()}
                  className="gap-1.5 text-xs px-3 py-1.5"
                >
                  <Printer size={13} />
                  Print Details
                </Button>
                <Button
                  onClick={() => setSelectedOrderDetails(null)}
                  className="text-xs px-3 py-1.5"
                >
                  Close
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Email Log Details Modal */}
      {selectedMailDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-background rounded-xl border border-line shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-start justify-between p-5 border-b border-line bg-panel/30">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Mail size={18} className="text-accent" />
                  <span className="font-serif text-xl font-bold">Email Delivery Details</span>
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${
                      selectedMailDetails.status === "Sent"
                        ? "bg-emerald-50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 border-emerald-200"
                        : selectedMailDetails.status === "Failed"
                        ? "bg-red-50 dark:bg-red-950/20 text-red-700 dark:text-red-300 border-red-200"
                        : "bg-yellow-50 dark:bg-yellow-950/20 text-yellow-700 dark:text-yellow-300 border-yellow-200"
                    }`}
                  >
                    {selectedMailDetails.status}
                  </span>
                </div>
                <p className="text-xs text-muted truncate max-w-[480px]">{selectedMailDetails.subject}</p>
              </div>
              <button
                onClick={() => setSelectedMailDetails(null)}
                className="p-1.5 border border-line rounded text-muted hover:text-foreground hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="overflow-y-auto p-5 space-y-4 text-xs">
              {/* Delivery Meta Grid */}
              <div className="grid gap-3 sm:grid-cols-2 p-4 rounded-lg border border-line bg-panel/10">
                <div>
                  <span className="text-[11px] text-muted block">Email Type</span>
                  <span className="font-semibold">{formatEmailTypeLabel(selectedMailDetails.emailType)}</span>
                </div>
                <div>
                  <span className="text-[11px] text-muted block">Related Order</span>
                  {selectedMailDetails.orderId ? (
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-accent">#{selectedMailDetails.orderId}</span>
                      <button
                        onClick={() => {
                          const matchedOrder = orders.find((o) => o.id === selectedMailDetails.orderId);
                          if (matchedOrder) {
                            setSelectedMailDetails(null);
                            setSelectedOrderDetails(matchedOrder);
                          }
                        }}
                        className="text-[10px] text-accent underline hover:opacity-80"
                      >
                        View Order
                      </button>
                    </div>
                  ) : (
                    <span className="text-muted italic">None</span>
                  )}
                </div>
                <div>
                  <span className="text-[11px] text-muted block">Recipient Email</span>
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate">{selectedMailDetails.recipient}</span>
                    <button
                      onClick={() => copyToClipboard(selectedMailDetails.recipient, "mail-recipient")}
                      className="p-0.5 text-muted hover:text-foreground"
                      title="Copy recipient email"
                    >
                      {copyFeedback === "mail-recipient" ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                    </button>
                  </div>
                </div>
                <div>
                  <span className="text-[11px] text-muted block">Customer Name</span>
                  <span className="font-semibold">{selectedMailDetails.customerName || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-muted block">Sent / Created At</span>
                  <span>{selectedMailDetails.createdAt ? new Date(selectedMailDetails.createdAt).toLocaleString() : "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-muted block">Delivery Attempts</span>
                  <span className="font-semibold">{selectedMailDetails.attempts || 1}</span>
                </div>
              </div>

              {/* SMTP Provider Details */}
              <div className="p-4 rounded-lg border border-line bg-panel/10 space-y-2">
                <span className="text-[11px] uppercase tracking-wider text-accent font-semibold block">
                  SMTP Provider Handshake
                </span>
                <div className="space-y-1.5">
                  <div>
                    <span className="text-[11px] text-muted block">Provider Message ID</span>
                    <span className="font-mono text-[11px] break-all bg-background px-2 py-1 rounded border border-line block">
                      {selectedMailDetails.messageId || "Not assigned by SMTP relay"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[11px] text-muted block">SMTP Relay Response</span>
                    <span className="font-mono text-[11px] break-all bg-background px-2 py-1 rounded border border-line block">
                      {selectedMailDetails.response || "No response string recorded"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Error Message if Failed */}
              {selectedMailDetails.errorMessage && (
                <div className="p-4 rounded-lg border border-red-300 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20 text-red-800 dark:text-red-300 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <AlertCircle size={14} />
                    <span>Provider Failure Trace</span>
                  </div>
                  <pre className="font-mono text-[11px] whitespace-pre-wrap break-all mt-1 bg-red-100/50 dark:bg-red-900/30 p-2 rounded">
                    {selectedMailDetails.errorMessage}
                  </pre>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-line bg-panel/30 flex justify-between items-center">
              <Button
                variant="outline"
                onClick={() => handleResendEmail(selectedMailDetails)}
                disabled={resendingLogId === selectedMailDetails.id}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 text-accent border-accent/40 hover:bg-accent hover:text-background"
              >
                {resendingLogId === selectedMailDetails.id ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <RotateCcw size={13} />
                )}
                <span>{resendingLogId === selectedMailDetails.id ? "Sending..." : "Resend This Email"}</span>
              </Button>
              <Button
                onClick={() => setSelectedMailDetails(null)}
                className="text-xs px-4 py-1.5"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
