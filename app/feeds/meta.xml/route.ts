import { loadPublicCatalog } from "@/lib/catalog";
import { productHref, type CatalogProduct } from "@/lib/catalog-model";
import { productComingSoon } from "@/lib/product-launch";
import { loadShopShipping } from "@/lib/storely-shop";

export const dynamic = "force-dynamic";

function xml(value: string) {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function plain(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

function amount(value: number, currency: string) {
  return `${value.toFixed(2)} ${currency}`;
}

function soldOut(product: CatalogProduct) {
  if (product.tracked && product.stock <= 0) return true;
  const tracked = product.variants.filter((variant) => variant.tracked);
  return tracked.length > 0 && tracked.length === product.variants.length && tracked.every((variant) => variant.stock <= 0);
}

// Storely keeps a sale through ends_on inclusive, compared with the UTC date.
function saleWindow(endsOn: string | null) {
  if (!endsOn) return "";
  const today = new Date().toISOString().slice(0, 10);
  return `${today}T00:00Z/${endsOn}T23:59Z`;
}

function item(product: CatalogProduct, origin: string, currency: string, brand: string) {
  const images = product.media.filter((media) => media.kind === "image" && media.src).map((media) => media.src!);
  if (!images.length || product.price <= 0) return "";
  const title = (product.seoTitle || product.title).trim().slice(0, 150);
  const description = (plain(product.seoDescription || product.description) || title).slice(0, 5000);
  const onSale = product.compareAt != null && product.compareAt > product.price;
  const lines = [
    `<g:id>${xml(product.id)}</g:id>`,
    `<g:title>${xml(title)}</g:title>`,
    `<g:description>${xml(description)}</g:description>`,
    `<g:link>${xml(origin + productHref(product))}</g:link>`,
    `<g:image_link>${xml(images[0])}</g:image_link>`,
    ...images.slice(1, 11).map((src) => `<g:additional_image_link>${xml(src)}</g:additional_image_link>`),
    `<g:availability>${soldOut(product) ? "out of stock" : "in stock"}</g:availability>`,
    `<g:condition>new</g:condition>`,
    `<g:brand>${xml(product.vendor || brand)}</g:brand>`,
    `<g:price>${amount(onSale ? product.compareAt! : product.price, currency)}</g:price>`,
  ];
  if (onSale) {
    lines.push(`<g:sale_price>${amount(product.price, currency)}</g:sale_price>`);
    const effective = saleWindow(product.saleEndsOn);
    if (effective) lines.push(`<g:sale_price_effective_date>${effective}</g:sale_price_effective_date>`);
  }
  if (product.category) lines.push(`<g:product_type>${xml(product.category)}</g:product_type>`);
  return `<item>${lines.join("")}</item>`;
}

export async function GET(request: Request) {
  const result = await loadPublicCatalog();
  if (result.status !== "ready") return new Response("Catalog unavailable", { status: 503 });
  const origin = new URL(request.url).origin;
  const { currency } = await loadShopShipping(request.headers.get("host"));
  const { catalog } = result;
  const items = catalog.products
    .filter((product) => !productComingSoon(product))
    .map((product) => item(product, origin, currency, catalog.name))
    .filter(Boolean);
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
<channel>
<title>${xml(catalog.name)}</title>
<link>${xml(origin)}</link>
<description>${xml(catalog.name)}</description>
${items.join("\n")}
</channel>
</rss>
`;
  return new Response(body, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=300",
    },
  });
}
