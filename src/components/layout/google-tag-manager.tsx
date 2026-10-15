import Script from "next/script";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID || "GTM-WGMBX3QJ";

/**
 * GoogleTagManager
 *
 * Renders the official GTM snippet in two parts:
 *   1. Head script � loaded `beforeInteractive` so the dataLayer is
 *      available before any other scripts push events.
 *   2. Noscript iframe � rendered as a React element that Next.js places
 *      immediately after the opening <body> tag via the layout.
 *
 * GA4 (G-7XT36T2GJG), Meta Pixel, and Microsoft Clarity are loaded via
 * their own dedicated components and are NOT duplicated here.
 * If you later add those tags inside GTM as well, disable the standalone
 * script components to avoid duplicate page-view events.
 */

/** Part 1 � must be rendered inside <head> via layout metadata or Script. */
export function GoogleTagManagerScript() {
  if (!GTM_ID) return null;

  return (
    <Script
      id="gtm-script"
      strategy="beforeInteractive"
      dangerouslySetInnerHTML={{
        __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`,
      }}
    />
  );
}

/** Part 2 � must be rendered as the first child of <body>. */
export function GoogleTagManagerNoScript() {
  if (!GTM_ID) return null;

  return (
    <noscript>
      <iframe
        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
        height="0"
        width="0"
        style={{ display: "none", visibility: "hidden" }}
        title="Google Tag Manager"
      />
    </noscript>
  );
}
