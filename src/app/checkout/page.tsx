"use client";

import { useEffect, useRef } from "react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useRouter } from "next/navigation";
import { RootState, clearCart, createOrder } from "@/store/store";
import { CartClient } from "@/components/commerce/cart-client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/utils";
import { initiateCheckout as trackInitiateCheckout } from "@/lib/metaPixel";
import { trackBeginCheckout, trackPurchase } from "@/lib/analytics";
import { OrderNotificationData, EmailSendResult } from "@/types/email";
import Link from "next/link";
import { CheckCircle2, RotateCcw, ShoppingBag, Truck } from "lucide-react";
import { GoogleCustomerReviews } from "@/components/commerce/google-customer-reviews";

export default function CheckoutPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { cart, products, user, coupon } = useSelector((s: RootState) => s.commerce);

  const subtotal = cart.reduce((acc, item) => {
    const p = products.find((prod) => prod.id === item.id);
    return acc + (p ? p.price * item.qty : 0);
  }, 0);

  const discountAmount = coupon ? Math.round((subtotal * coupon.discountPercent) / 100) : 0;
  const grandTotal = Math.max(0, subtotal - discountAmount);

  // Fire InitiateCheckout / BeginCheckout once when visitor reaches checkout
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (checkoutTracked.current) return;
    if (cart.length === 0) return;

    // Wait until products are hydrated in Redux or items have SKUs attached
    const hasCatalogData = products.length > 0 || cart.some((i) => i.sku);
    if (hasCatalogData) {
      checkoutTracked.current = true;
      trackInitiateCheckout(cart, products, grandTotal);
      const itemsData = cart
        .map((i) => {
          const p = products.find((prod) => prod.id === i.id);
          return p ? { id: p.id, name: p.name, price: p.price, qty: i.qty } : null;
        })
        .filter((i): i is NonNullable<typeof i> => Boolean(i));
      trackBeginCheckout(grandTotal, itemsData);
    }
  }, [cart, products, grandTotal]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!checkoutTracked.current && cart.length > 0) {
        checkoutTracked.current = true;
        trackInitiateCheckout(cart, products, grandTotal);
        const itemsData = cart
          .map((i) => {
            const p = products.find((prod) => prod.id === i.id);
            return p ? { id: p.id, name: p.name, price: p.price, qty: i.qty } : null;
          })
          .filter((i): i is NonNullable<typeof i> => Boolean(i));
        trackBeginCheckout(grandTotal, itemsData);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [cart, products, grandTotal]);

  // Pre-fill user details if logged in (guest checkout is allowed)
  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
    }
  }, [user]);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [zip, setZip] = useState("");
  const [phone, setPhone] = useState("");
  const [payMethod, setPayMethod] = useState("cod"); // default to COD

  // Card details states
  const [cardNum, setCardNum] = useState("");
  const [cardExp, setCardExp] = useState("");
  const [cardCvc, setCardCvc] = useState("");

  const [orderPlaced, setOrderPlaced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatedId, setGeneratedId] = useState("");
  const [error, setError] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [requestMessage, setRequestMessage] = useState("");
  const [placedOrderNotificationData, setPlacedOrderNotificationData] = useState<OrderNotificationData | null>(null);

  const buildOrderNotificationData = (orderId: string, actionType: OrderNotificationData["actionType"]): OrderNotificationData => {
    const orderedProducts = cart
      .map((item) => {
        const product = products.find((prod) => prod.id === item.id);
        if (!product) return null;

        return {
          productName: product.name,
          quantity: item.qty,
          size: item.size,
          color: item.color,
          unitPrice: product.price,
          lineTotal: product.price * item.qty
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      customerName: name,
      customerEmail: email,
      customerPhone: phone,
      orderId,
      products: orderedProducts,
      totalAmount: grandTotal,
      shippingAddress: `${address}, ${city}, ${zip}`,
      dateTime: new Date().toLocaleString(),
      actionType
    };
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError("");
    setEmailMessage("");
    setRequestMessage("");

    if (cart.length === 0) {
      setError("Your cart is empty.");
      return;
    }

    if (!name || !email || !address || !city || !zip || !phone) {
      setError("Please fill in all shipping details.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }



    setIsSubmitting(true);

    try {
      const orderId = `SAW-${Math.floor(100000 + Math.random() * 900000)}`;

      // Save order to Hostinger MySQL Database — server validates product
      // existence and prices against the live DB. Only commit client state
      // after the server confirms the order was recorded.
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: orderId,
          name,
          email,
          address,
          city,
          zip,
          phone,
          date: new Date().toLocaleDateString(),
          status: "Processing",
          method: payMethod,
          couponCode: coupon?.code,
          discount: discountAmount,
          items: cart.map((item) => ({
            id: item.id,
            qty: item.qty,
            size: item.size,
            color: item.color,
          })),
        }),
      });

      let orderData: any;
      try {
        orderData = await orderRes.json();
      } catch {
        orderData = null;
      }

      if (!orderRes.ok || !orderData?.ok) {
        // Server rejected the order — do NOT show success. Show the server message.
        setError(
          orderData?.message ||
            "Your order could not be placed. Please try again or contact support."
        );
        return;
      }

      // Server confirmed the order — now commit to client state.
      const serverVerifiedTotal: number = orderData.total ?? grandTotal;
      const newOrder = {
        id: orderId,
        items: cart,
        total: serverVerifiedTotal,
        name,
        email,
        address,
        city,
        zip,
        phone,
        date: new Date().toLocaleDateString(),
        status: "Processing",
        couponCode: coupon?.code,
        discount: discountAmount,
      };

      const notificationData = buildOrderNotificationData(orderId, "Placed");
      dispatch(createOrder(newOrder));
      setPlacedOrderNotificationData(notificationData);

      // Track purchase event across GA4, Clarity, Meta Pixel, and Session intelligence
      const purchasedItems = cart
        .map((i) => {
          const p = products.find((prod) => prod.id === i.id);
          return p ? { id: p.id, name: p.name, price: p.price, qty: i.qty } : null;
        })
        .filter((i): i is NonNullable<typeof i> => Boolean(i));
      trackPurchase({ id: orderId, total: serverVerifiedTotal }, purchasedItems);

      try {
        const notifyRes = await fetch("/api/notify/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(notificationData),
        });
        const notification: EmailSendResult = await notifyRes.json();
        setEmailMessage(notification.message);
      } catch (err) {
        console.error("Failed to send order notification email:", err);
      }

      dispatch(clearCart());
      setGeneratedId(orderId);
      setOrderPlaced(true);

    } catch (err: any) {
      setError(err?.message || "An error occurred while placing your order. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOrderRequest = async (actionType: "Replacement" | "Return") => {
    if (!placedOrderNotificationData) return;

    setRequestMessage("");
    const notifyRes = await fetch("/api/notify/order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...placedOrderNotificationData,
        actionType,
        dateTime: new Date().toLocaleString()
      }),
    });
    const notification: EmailSendResult = await notifyRes.json();
    setRequestMessage(notification.message);
  };

  if (orderPlaced) {
    return (
      <section className="container-lux py-24 max-w-2xl text-center">
        <GoogleCustomerReviews orderId={generatedId} email={email} deliveryCountry="PK" />
        <div className="flex justify-center mb-6">
          <CheckCircle2 size={80} className="text-green-600 animate-bounce" />
        </div>
        <h1 className="font-serif text-5xl mb-4">Order Placed Successfully!</h1>
        <p className="text-xl font-medium tracking-wide text-accent uppercase mb-6">
          Order ID: #{generatedId}
        </p>
        
        <div className="glass p-8 rounded text-left border border-line mb-10 leading-8 text-muted">
          <p className="font-semibold text-foreground mb-3 flex items-center gap-2">
            <Truck size={18} className="text-accent" /> Shipment Details:
          </p>
          <p>• <b>Recipient:</b> {name}</p>
          <p>• <b>Email:</b> {email}</p>
          <p>• <b>Delivery Address:</b> {address}, {city}, {zip}</p>
          <p>• <b>Phone Number:</b> {phone}</p>
          <p>• <b>Payment Method:</b> {payMethod === "cod" ? "Cash on Delivery (COD)" : "Direct Bank Transfer / Mobile Wallet"}</p>
          <p>• <b>Grand Total:</b> {formatPrice(subtotal)} (Free Shipping)</p>
          
          {payMethod === "cod" && (
            <div className="mt-6 p-4 bg-accent/10 border border-accent/20 text-foreground text-xs leading-5">
              <b>Cash on Delivery Note:</b> Since you selected COD, our team will call/SMS you on <b>{phone}</b> to confirm this order. Your package will ship once confirmed and reach you within 2-4 business days.
            </div>
          )}
        </div>

        {emailMessage && (
          <div className={`mb-6 rounded border p-4 text-sm ${emailMessage.includes("failed") ? "border-yellow-200 bg-yellow-50 text-yellow-800" : "border-green-200 bg-green-50 text-green-700"}`}>
            {emailMessage}
          </div>
        )}

        <div className="mb-8 grid gap-3 sm:grid-cols-2">
          <Button variant="outline" onClick={() => handleOrderRequest("Replacement")} className="gap-2">
            <RotateCcw size={16} /> Request Replacement
          </Button>
          <Button variant="outline" onClick={() => handleOrderRequest("Return")} className="gap-2">
            <RotateCcw size={16} /> Request Return / Refund
          </Button>
        </div>

        {requestMessage && (
          <div className={`mb-6 rounded border p-4 text-sm ${requestMessage.includes("failed") ? "border-yellow-200 bg-yellow-50 text-yellow-800" : "border-green-200 bg-green-50 text-green-700"}`}>
            {requestMessage}
          </div>
        )}

        <Link href="/shop">
          <Button className="px-8 py-3">
            <ShoppingBag size={16} className="mr-2" /> Continue Shopping
          </Button>
        </Link>
      </section>
    );
  }

  return (
    <section className="container-lux py-10 sm:py-14">
      <h1 className="mb-6 sm:mb-10 font-serif text-4xl sm:text-6xl">Checkout</h1>
      <div className="grid gap-8 lg:gap-10 lg:grid-cols-[1.2fr_0.8fr]">
        <form className="grid gap-4" onSubmit={handlePlaceOrder}>
          <h2 className="tracked-luxury mb-2 text-sm">Shipping Address</h2>
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded">
              {error}
            </div>
          )}
          
          <Input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Email address" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="Address" value={address} onChange={(e) => setAddress(e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
            <Input placeholder="ZIP code" value={zip} onChange={(e) => setZip(e.target.value)} />
          </div>
          <Input placeholder="Phone number (e.g. 03XXXXXXXXX)" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />

          <h2 className="tracked-luxury mt-6 mb-2 text-sm">Payment Method</h2>
          <div className="grid gap-3 border border-line p-4 bg-background/50 rounded">
            <label className="flex items-center gap-2.5 cursor-pointer py-1">
              <input
                type="radio"
                name="pay"
                checked={payMethod === "cod"}
                onChange={() => setPayMethod("cod")}
                className="accent-[var(--accent)]"
              />
              <div>
                <span className="font-medium">Cash on Delivery (COD)</span>
                <span className="block text-xs text-muted">Pay in cash when package is delivered to your doorstep. Nationwide delivery!</span>
              </div>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer py-1 border-t border-line/40 pt-3">
              <input
                type="radio"
                name="pay"
                checked={payMethod === "bank"}
                onChange={() => setPayMethod("bank")}
                className="accent-[var(--accent)]"
              />
              <div>
                <span className="font-medium">Direct Bank Transfer / Mobile Wallet (JazzCash / EasyPaisa)</span>
                <span className="block text-xs text-muted">Transfer directly to our store bank account or JazzCash/EasyPaisa number.</span>
              </div>
            </label>
          </div>

          {payMethod === "bank" && (
            <div className="mt-4 p-4 border border-line rounded bg-background/50 grid gap-2 text-xs leading-relaxed">
              <h3 className="tracked-luxury text-accent text-xs font-semibold mb-1">Bank &amp; Wallet Details</h3>
              <p>• <b>Bank Name:</b> Meezan Bank / HBL</p>
              <p>• <b>Account Title:</b> Sawera Collection</p>
              <p>• <b>Helpline / WhatsApp Proof:</b> +92 306 6378857</p>
              <p className="text-muted mt-1">Please share your payment screenshot on WhatsApp with your Order ID after placing the order.</p>
            </div>
          )}

          <Button type="submit" disabled={isSubmitting} className="mt-6 w-full py-4 text-base font-semibold uppercase tracking-wider">
            {isSubmitting ? "Placing your order..." : "Place Order"}
          </Button>
        </form>
        
        <div>
          <CartClient checkout />
        </div>
      </div>
    </section>
  );
}
