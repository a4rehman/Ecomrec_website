import { configureStore, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { Product } from "@/data/products";

import { metaPixelMiddleware } from "@/lib/metaPixel";

export type Line = {
  id: string;
  productId?: string;
  name?: string;
  productName?: string;
  qty: number;
  quantity?: number;
  size?: string;
  color?: string;
  price?: number;
  unitPrice?: number;
  lineTotal?: number;
  image?: string;
  sku?: string;
  category?: string;
};
export type User = { id?: string; email: string; name: string; role: "admin" | "user" };
export type Order = {
  id: string;
  items: Line[];
  total: number;
  name: string;
  email: string;
  address: string;
  city: string;
  zip: string;
  phone: string;
  date: string;
  status: string;
  method?: string;
  createdAt?: string | Date;
  couponCode?: string;
  discount?: number;
};

export type Coupon = {
  code: string;
  discountPercent: number;
  description?: string;
};

type CommerceState = {
  cart: Line[];
  wishlist: string[];
  recentlyViewed: string[];
  darkMode: boolean;
  cartDrawerOpen: boolean;
  products: Product[];
  user: User | null;
  priceTier: "all" | "premium" | "simple";
  orders: Order[];
  coupon: Coupon | null;
};

const initialState: CommerceState = {
  cart: [],
  wishlist: [],
  recentlyViewed: [],
  darkMode: false,
  cartDrawerOpen: false,
  products: [] as Product[],

  user: null,
  priceTier: "all",
  orders: [],
  coupon: null
};

const commerceSlice = createSlice({
  name: "commerce",
  initialState,
  reducers: {
    openCartDrawer: (state) => {
      state.cartDrawerOpen = true;
    },
    closeCartDrawer: (state) => {
      state.cartDrawerOpen = false;
    },
    addToCart: (state, action: PayloadAction<Line>) => {
      const found = state.cart.find((i) => i.id === action.payload.id && i.size === action.payload.size && i.color === action.payload.color);
      if (found) found.qty += action.payload.qty;
      else state.cart.push(action.payload);
    },
    updateQty: (state, action: PayloadAction<{ id: string; size?: string; color?: string; qty: number }>) => {
      state.cart = state.cart.map((i) => {
        const matches = i.id === action.payload.id &&
          (action.payload.size === undefined || i.size === action.payload.size) &&
          (action.payload.color === undefined || i.color === action.payload.color);
        return matches ? { ...i, qty: Math.max(1, action.payload.qty) } : i;
      });
    },
    removeFromCart: (state, action: PayloadAction<string | { id: string; size?: string; color?: string }>) => {
      if (typeof action.payload === "string") {
        state.cart = state.cart.filter((i) => i.id !== action.payload);
      } else {
        const target = action.payload;
        state.cart = state.cart.filter((i) => !(i.id === target.id && (target.size === undefined || i.size === target.size) && (target.color === undefined || i.color === target.color)));
      }
    },
    applyCoupon: (state, action: PayloadAction<Coupon>) => {
      state.coupon = action.payload;
    },
    removeCoupon: (state) => {
      state.coupon = null;
    },
    toggleWishlist: (state, action: PayloadAction<string>) => {
      state.wishlist = state.wishlist.includes(action.payload)
        ? state.wishlist.filter((id) => id !== action.payload)
        : [...state.wishlist, action.payload];
    },
    viewProduct: (state, action: PayloadAction<string | Product>) => {
      const id = typeof action.payload === "string" ? action.payload : action.payload.id;
      state.recentlyViewed = [id, ...state.recentlyViewed.filter((item) => item !== id)].slice(0, 6);
      const payload = action.payload;
      if (typeof payload === "object" && payload !== null && !state.products.some((p) => p.id === (payload as Product).id)) {
        state.products.push(payload as Product);
      }
    },
    toggleDarkMode: (state) => {
      state.darkMode = !state.darkMode;
    },
    setDarkMode: (state, action: PayloadAction<boolean>) => {
      state.darkMode = action.payload;
    },
    clearCart: (state) => {
      state.cart = [];
    },
    setProducts: (state, action: PayloadAction<Product[]>) => {
      state.products = action.payload;
    },
    setOrders: (state, action: PayloadAction<Order[]>) => {
      state.orders = action.payload;
    },
    addProduct: (state, action: PayloadAction<Product>) => {
      state.products.push(action.payload);
    },
    updateProduct: (state, action: PayloadAction<Product>) => {
      state.products = state.products.map(p => p.id === action.payload.id ? action.payload : p);
    },
    deleteProduct: (state, action: PayloadAction<string>) => {
      state.products = state.products.filter(p => p.id !== action.payload);
    },
    loginUser: (state, action: PayloadAction<User>) => {
      state.user = action.payload;
    },
    logoutUser: (state) => {
      state.user = null;
    },
    setPriceTier: (state, action: PayloadAction<"all" | "premium" | "simple">) => {
      state.priceTier = action.payload;
    },
    createOrder: (state, action: PayloadAction<Order>) => {
      state.orders.push(action.payload);
    },
    updateOrderStatus: (state, action: PayloadAction<{ id: string; status: string }>) => {
      state.orders = state.orders.map(o => o.id === action.payload.id ? { ...o, status: action.payload.status } : o);
    },
    deleteOrder: (state, action: PayloadAction<string>) => {
      state.orders = state.orders.filter(o => o.id !== action.payload);
    }
  }
});

export const {
  openCartDrawer,
  closeCartDrawer,
  addToCart,
  updateQty,
  removeFromCart,
  applyCoupon,
  removeCoupon,
  toggleWishlist,
  viewProduct,
  toggleDarkMode,
  setDarkMode,
  clearCart,
  setProducts,
  setOrders,
  addProduct,
  updateProduct,
  deleteProduct,
  loginUser,
  logoutUser,
  setPriceTier,
  createOrder,
  updateOrderStatus,
  deleteOrder
} = commerceSlice.actions;

export const store = configureStore({
  reducer: { commerce: commerceSlice.reducer },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(metaPixelMiddleware)
});
export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
