import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Suspense } from "react";
import "./globals.css";
import { SiteProvider } from "@/components/site";
import { Shell } from "@/components/shell";
import { StorePopupSlot } from "@/components/store-popup-slot";
import { loadPublicCatalog } from "@/lib/catalog";
import { GoogleTags } from "@/components/google-tags";
import { MetaPixel } from "@/components/meta-pixel";
import { loadShopFreeShipping, loadShopGoogle, loadShopMeta, loadShopQuiz } from "@/lib/storely-shop";
import { loadPublicEvents } from "@/lib/cms-events";
import { VisitTracker } from "@/components/visit-tracker";
import { CookieBanner } from "@/components/cookie-banner";

const SITE_URL = "https://www.olisafecare.com";
const SITE_NAME = "Oli Safe Care";
const SITE_TITLE = "Oli Safe Care | טיפוח בטוח להריון, לאחר לידה ולתינוקות";
const SITE_DESCRIPTION = "מוצרי טיפוח בטוחים להריון, לאחר לידה ולתינוקות, שפותחו בשיתוף רופאים ומומחים. באישור משרד הבריאות, מבוססי מחקרים מדעיים ולא נוסו על בעלי חיים.";

const siteJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", "@id": `${SITE_URL}/#website`, url: SITE_URL, name: SITE_NAME, alternateName: ["Oli", "אולי"], inLanguage: "he-IL" },
    { "@type": "Organization", "@id": `${SITE_URL}/#organization`, url: SITE_URL, name: SITE_NAME, logo: `${SITE_URL}/assets/logo-brown.png`, sameAs: ["https://youtube.com/@olisafecare"] },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: { type: "website", locale: "he_IL", url: SITE_URL, siteName: SITE_NAME, title: SITE_TITLE, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const host = (await headers()).get("host");
  const [result, events, quiz, meta, google, freeShippingFrom] = await Promise.all([loadPublicCatalog(), loadPublicEvents(), loadShopQuiz(host), loadShopMeta(host), loadShopGoogle(host), loadShopFreeShipping(host)]);
  const helloCookie = (await cookies()).get("oli_hello")?.value ?? "";
  let hello = "";
  try { hello = decodeURIComponent(helloCookie).trim().slice(0, 40); } catch { hello = ""; }
  return (
    <html lang="he" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Frank+Ruhl+Libre:wght@400;500;700&family=Google+Sans:wght@400;500;700&family=Heebo:wght@300;400;500;600;700&family=Playfair+Display:wght@500;600;700&display=swap" rel="stylesheet" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }} />
      </head>
      <body>
        {result.status === "ready" ? (
          <SiteProvider products={result.catalog.products} collections={result.catalog.collections} events={events} storeName={result.catalog.name} freeShippingFrom={freeShippingFrom}>
            <Shell hello={hello} quiz={quiz}>{children}</Shell>
            <Suspense fallback={null}>
              <StorePopupSlot />
            </Suspense>
            <VisitTracker />
            <CookieBanner />
            <GoogleTags config={google} />
            <Suspense fallback={null}>
              <MetaPixel config={meta} />
            </Suspense>
          </SiteProvider>
        ) : (
          <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 32, textAlign: "center" }}>
            <p style={{ fontSize: 22 }}>{result.status === "inactive" ? "החנות לא פעילה." : "לא הצלחנו לטעון את הקטלוג."}</p>
          </main>
        )}
      </body>
    </html>
  );
}
