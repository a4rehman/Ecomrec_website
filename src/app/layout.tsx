import type { Metadata } from "next";
import { Playfair_Display, Poppins } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/commerce/cart-drawer";
import { CartToast } from "@/components/commerce/cart-toast";
import { Analytics } from "@vercel/analytics/next";
import { MetaPixel } from "@/components/layout/meta-pixel";
import { ElevenLabsAgent } from "@/components/layout/elevenlabs-agent";
import { AnalyticsScripts } from "@/components/layout/analytics-scripts";
import { GoogleCustomerReviewsBadge } from "@/components/layout/google-customer-reviews-badge";
import {
  GoogleTagManagerScript,
  GoogleTagManagerNoScript,
} from "@/components/layout/google-tag-manager";
import { localBusinessSchema, organizationSchema, websiteSchema } from "@/lib/seo";

const sans = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
  preload: true
});
const serif = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-serif",
  display: "swap",
  preload: true
});

const siteUrl = "https://www.saweracollection.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Pakistani Women's Suits Online | Lawn, Cotton & 3 Piece Suits | Sawera Collection",
    template: "%s | Sawera Collection"
  },
  description: "Shop premium Pakistani women's lawn suits, embroidered dresses, cotton suits & 3-piece collections with delivery across Pakistan.",
  keywords: ["pakistani women's suits", "lawn suits pakistan", "3 piece lawn suit", "cotton suits for women", "embroidered lawn suits", "ready to wear suits", "pakistani dresses online", "women fashion pakistan", "luxury collection", "sawera collection"],
  authors: [{ name: "Sawera Collection" }],
  creator: "Sawera Collection",
  publisher: "Sawera Collection",
  verification: {
    google: "No25eAQCPUZaYStZfV7k7UufgSbwsr_Rsal5jVmicPA"
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 }
  },
  openGraph: {
    type: "website",
    locale: "en_PK",
    url: siteUrl,
    siteName: "Sawera Collection",
    title: "Pakistani Women's Suits Online | Lawn, Cotton & 3 Piece Suits | Sawera Collection",
    description: "Shop premium Pakistani women's lawn suits, embroidered dresses, cotton suits & 3-piece collections with delivery across Pakistan.",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Sawera Collection - Pakistani Women's Suits" }]
  },
  twitter: {
    card: "summary_large_image",
    title: "Pakistani Women's Suits Online | Sawera Collection",
    description: "Shop premium Pakistani women's lawn suits, embroidered dresses, cotton suits & 3-piece collections with delivery across Pakistan.",
    images: ["/og-image.jpg"]
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" }
    ],
    shortcut: "/favicon.svg",
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
      { url: "/sawera-logo.png" }
    ]
  },
  alternates: {
    canonical: siteUrl
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      {/* GTM head script � loaded before interactive so dataLayer is ready */}
      <GoogleTagManagerScript />
      <body className={`${sans.variable} ${serif.variable} antialiased`}>
        {/* GTM noscript fallback � must be first child of <body> */}
        <GoogleTagManagerNoScript />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=localStorage.getItem("jahanara_dark_mode");if(d==="true"){document.documentElement.classList.add("dark");}}catch(e){}})();`
          }}
        />
        {/*
          Meta Pixel — synchronous queue stub.
          Plain inline <script> (not Next.js <Script strategy>): runs before React
          hydration so window.fbq is defined as a queuing function before any
          useEffect fires. Events dispatched before fbevents.js finishes loading
          are queued by the stub and replayed automatically when the SDK arrives.
          The fbevents.js async <script> tag is injected by the stub itself.
        */}
        {process.env.NEXT_PUBLIC_META_PIXEL_ID && (
          <script
            dangerouslySetInnerHTML={{
              __html: `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${process.env.NEXT_PUBLIC_META_PIXEL_ID}');fbq('track','PageView');`
            }}
          />
        )}
        <Providers>
          <Header />
          <CartDrawer />
          <CartToast />
          <main>{children}</main>
          <Footer />
          {/* Register WebMCP tool for agents */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){
              if (navigator.modelContext && typeof navigator.modelContext.registerTool === 'function'){
                navigator.modelContext.registerTool({
                  name: 'sawera-product-lookup',
                  description: 'Lookup Sawera product data by SKU or slug',
                  inputSchema: {
                    type: 'object',
                    properties: { identifier: {type:'string', description:'SKU or slug'} },
                    required: ['identifier']
                  },
                  async execute({ identifier }) {
                    const res = await fetch('/api/mcp/product?i=' + encodeURIComponent(identifier));
                    return await res.json();
                  }
                });
              }
            })();`
          }}
        />
          <MetaPixel />
          <AnalyticsScripts />
          <ElevenLabsAgent />
          <GoogleCustomerReviewsBadge />
        </Providers>
      </body>
    </html>
  );
}
