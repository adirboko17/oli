import "server-only";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import { STORE_ID } from "@/lib/store";
import { emptyCatalogPage, paragraphs, type CatalogBundle, type CatalogCodeOffer, type CatalogCollection, type CatalogMedia, type CatalogPage, type CatalogProduct, type CatalogVariant, type PublicCatalog } from "@/lib/catalog-model";

export type CatalogLoad =
  | { status: "ready"; catalog: PublicCatalog }
  | { status: "inactive" }
  | { status: "error" };

async function fetchPublicCatalog(): Promise<CatalogLoad> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { status: "error" };
  try {
    const supabase = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { data, error } = await supabase.rpc("store_public_catalog", { target_store: STORE_ID });
    if (error) return { status: "error" };
    if (data == null) return { status: "inactive" };
    const catalog = await parseCatalog(data);
    return catalog ? { status: "ready", catalog } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

const readCachedCatalog = unstable_cache(async () => {
  const result = await fetchPublicCatalog();
  if (result.status !== "ready") throw new Error(result.status);
  return result;
}, ["public-catalog-stock", STORE_ID], { revalidate: 60 });

export const loadPublicCatalog = cache(async (): Promise<CatalogLoad> => {
  try {
    return await readCachedCatalog();
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    if (message === "inactive") return { status: "inactive" };
    if (message === "error") return { status: "error" };
    return fetchPublicCatalog();
  }
});

async function parseCatalog(data: unknown): Promise<PublicCatalog | null> {
  const row = record(data);
  if (!row || !Array.isArray(row.products)) return null;
  const products = (await Promise.all(row.products.map(parseProduct))).filter((product): product is CatalogProduct => product !== null);
  return {
    name: text(row.name),
    hostname: text(row.hostname),
    products,
    collections: Array.isArray(row.collections) ? row.collections.flatMap(parseCollection) : [],
  };
}

function parseCollection(value: unknown): CatalogCollection[] {
  const row = record(value);
  const title = text(row?.title).trim();
  if (!row || !title || row.hidden === true) return [];
  const productIds = Array.isArray(row.productIds) ? row.productIds.filter((id): id is string => typeof id === "string" && id.length > 0) : [];
  const subcategories = Array.isArray(row.subcategories)
    ? [...new Set(row.subcategories.flatMap((name) => (typeof name === "string" && name.trim() ? [name.trim()] : [])))]
    : [];
  return [{ id: typeof row.id === "string" && row.id ? row.id : title, title, description: text(row.description), productIds, subcategories, manualSort: row.manualSort === true }];
}

async function parseProduct(value: unknown): Promise<CatalogProduct | null> {
  const row = record(value);
  const price = money(row?.price);
  if (!row || typeof row.id !== "string" || typeof row.title !== "string" || price == null) return null;
  const media = Array.isArray(row.media) ? (await Promise.all(row.media.map(parseMedia))).filter((item): item is CatalogMedia => item !== null) : [];
  const variants = Array.isArray(row.variants) ? row.variants.map(parseVariant).filter((item): item is CatalogVariant => item !== null) : [];
  const sale = parseOffer(row.sale);
  const codeOffer = parseOffer(row.codeOffer);
  const was = money(record(row.sale)?.was);
  const endsOn = text(record(row.sale)?.endsOn);
  const bundles = parseBundles(row.merch);
  return {
    id: row.id,
    title: row.title,
    handle: typeof row.handle === "string" && row.handle ? row.handle : null,
    description: text(row.description),
    vendor: text(row.vendor),
    category: text(row.category),
    price: sale?.price ?? price,
    compareAt: sale ? (was ?? price) : money(row.compareAt),
    tags: Array.isArray(row.tags) ? row.tags.filter((tag): tag is string => typeof tag === "string") : [],
    variants: variants
      .map((variant) => (sale && sale.variants[variant.id] != null ? { ...variant, price: sale.variants[variant.id], was: variant.price ?? price } : variant))
      .sort((a, b) => a.position - b.position),
    media: media.sort((a, b) => a.position - b.position),
    bundles: sale ? bundles.map((item) => ({ ...item, price: sale.bundles.find((pack) => pack.qty === item.qty)?.price ?? item.price, was: item.price })) : bundles,
    faq: parseFaq(row.merch),
    page: parsePage(row.merch),
    badge: badgeLabel(row.merch),
    badgeHidden: badgeHidden(row.merch),
    saleBadge: sale?.badge ?? "",
    saleEndsOn: sale && /^\d{4}-\d{2}-\d{2}$/.test(endsOn) ? endsOn : null,
    codeOffer: codeOffer?.code ? codeOffer : null,
    headline: parseHeadline(row.merch),
    seoTitle: seoText(row.merch, "title", 70),
    seoDescription: seoText(row.merch, "description", 160),
    tracked: row.tracked === true,
    stock: whole(row.stock),
  };
}

function parseOffer(value: unknown): CatalogCodeOffer | null {
  const row = record(value);
  const price = money(row?.price);
  if (!row || price == null) return null;
  const variants: Record<string, number> = {};
  for (const [id, amount] of Object.entries(record(row.variants) ?? {})) {
    const parsed = money(amount);
    if (parsed != null) variants[id] = parsed;
  }
  const bundles = Array.isArray(row.bundles)
    ? row.bundles.flatMap((item) => {
        const pack = record(item);
        const qty = money(pack?.qty);
        const packPrice = money(pack?.price);
        return qty != null && packPrice != null ? [{ qty, price: packPrice }] : [];
      })
    : [];
  return {
    code: text(row.code).trim(),
    badge: text(row.badge).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 40),
    price,
    variants,
    bundles,
  };
}

function seoText(merch: unknown, key: "title" | "description", max: number) {
  const row = record(record(merch)?.seo);
  return text(row?.[key]).replace(/[\u0000-\u001f\u007f]/g, "").slice(0, max);
}

function parseVariant(value: unknown): CatalogVariant | null {
  const row = record(value);
  if (!row || typeof row.id !== "string") return null;
  return {
    id: row.id,
    title: text(row.title),
    sku: typeof row.sku === "string" && row.sku ? row.sku : null,
    price: money(row.price),
    position: money(row.position) ?? 0,
    stock: whole(row.stock),
    tracked: row.tracked === true,
  };
}

async function parseMedia(value: unknown): Promise<CatalogMedia | null> {
  const row = record(value);
  if (!row || typeof row.id !== "string" || typeof row.path !== "string") return null;
  const kind = /\.(mp4|webm|mov)(\?|$)/i.test(row.path) ? "video" : "image";
  return {
    id: row.id,
    position: money(row.position) ?? 0,
    src: await reachableMedia(row.path, kind),
    kind,
  };
}

async function reachableMedia(path: string, kind: "image" | "video") {
  if (!/^https?:\/\//i.test(path)) return null;
  const mediaRoot = `${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "")}/storage/v1/object/public/product-media/`;
  if (path.startsWith(mediaRoot) || kind === "video") return path;
  try {
    const response = await fetch(path, { method: "HEAD", redirect: "follow", next: { revalidate: 3600 } });
    const type = response.headers.get("content-type") ?? "";
    return response.ok && type.startsWith("image/") ? path : null;
  } catch {
    return null;
  }
}

function badgeLabel(value: unknown) {
  const badge = record(record(value)?.badge);
  return text(badge?.label).trim().slice(0, 24);
}

function badgeHidden(value: unknown) {
  return record(record(value)?.badge)?.hidden === true;
}

function parseHeadline(value: unknown) {
  const headline = record(record(value)?.headline);
  const subtitle = text(headline?.subtitle).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 120);
  return { mode: headline?.mode === "split" ? "split" as const : "single" as const, subtitle };
}

function parseBundles(value: unknown): CatalogBundle[] {
  const merch = record(value);
  if (!Array.isArray(merch?.bundles)) return [];
  const seen = new Set<number>();
  const bundles: CatalogBundle[] = [];
  for (const item of merch.bundles) {
    const row = record(item);
    const qty = money(row?.qty);
    const price = money(row?.price);
    if (qty == null || price == null || !Number.isInteger(qty) || qty < 1 || qty > 99 || price < 0) continue;
    if (seen.has(qty)) continue;
    seen.add(qty);
    const image = bundleImage(row?.image);
    const tag = text(row?.tag).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 24);
    bundles.push({ qty, price, label: text(row?.label) || `קנה ${qty}`, ...(image ? { image } : {}), ...(tag ? { tag } : {}) });
  }
  return bundles.sort((a, b) => a.qty - b.qty);
}

function bundleImage(value: unknown) {
  const raw = text(value).trim().slice(0, 500);
  const path = raw.split("?")[0] ?? "";
  if (!path || path.includes("..")) return "";
  return /^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/product-media\/[a-z0-9._/-]+\.(jpe?g|png|webp|gif|avif)$/i.test(path) ? path : "";
}

function parseFaq(value: unknown) {
  const merch = record(value);
  const page = record(merch?.page);
  const source = Array.isArray(page?.faqs) ? page.faqs : Array.isArray(merch?.faq) ? merch.faq : [];
  const allowed = new Set(["use", "ing", "post", "buy"]);
  const items: { q: string; a: string; tag: string }[] = [];
  for (const item of source) {
    const row = record(item);
    const q = text(row?.q).trim();
    const a = text(row?.a).trim();
    const tag = text(row?.tag).trim();
    if (!q || !a || !allowed.has(tag)) continue;
    items.push({ q, a, tag });
  }
  return items;
}

function parsePage(value: unknown): CatalogPage {
  const merch = record(value);
  const row = record(merch?.page);
  const page = emptyCatalogPage();
  if (!row) return page;
  page.highlights = highlightLabels(row.highlights);
  page.panels = objects(row.panels, 8).flatMap((item) => {
    const title = text(item.title);
    const paras = paragraphs(text(item.body));
    const links = panelLinks(item);
    const align = item.align === "left" ? "left" : "right";
    return title && paras.length ? [{ title, paras, align, links }] : [];
  });
  page.stories = objects(row.stories, 20).flatMap((item) => {
    const handle = text(item.handle);
    const raw = text(item.url).trim();
    const video = (raw.split("?")[0] ?? "");
    const url = /^https:\/\/([a-z0-9-]+\.)*instagram\.com\/\S+$/i.test(raw)
      ? raw
      : /^https:\/\/[a-z0-9.-]+\/storage\/v1\/object\/public\/product-media\/[a-z0-9._/-]+\.(mp4|webm|mov)$/i.test(video) && !video.includes("..")
        ? video
        : "";
    return handle || url ? [{ handle, url }] : [];
  });
  page.steps = objects(row.steps, 8).flatMap((item) => {
    const title = text(item.title);
    const body = text(item.body);
    return title && body ? [{ title, body }] : [];
  });
  page.ingredientsIntro = text(row.ingredientsIntro);
  page.ingredients = objects(row.ingredients, 12).flatMap((item) => {
    const en = text(item.en);
    const he = text(item.he);
    const body = text(item.body);
    return (en || he) && body ? [{ en, he, body }] : [];
  });
  page.inci = objects(row.inci, 60).flatMap((item) => {
    const inci = line(item.inci, 240);
    const he = line(item.he, 80);
    if (!inci) return [];
    return [{ inci, he, ...(item.key === true ? { key: true } : {}) }];
  });
  page.reviews = objects(row.reviews, 30).flatMap((item) => {
    const name = text(item.name);
    const body = text(item.body);
    if (!name || !body) return [];
    const raw = Number(item.rating);
    const rating = Number.isInteger(raw) && raw >= 1 && raw <= 5 ? raw : 5;
    return [{ name, title: text(item.title), body, initial: name.trim()[0]?.toUpperCase() || "•", date: text(item.date), rating, verified: item.verified === true }];
  });
  return page;
}

function highlightLabels(value: unknown) {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of value) {
    const label = text(item).replace(/[\u0000-\u001f]/g, "").slice(0, 40);
    const key = label.toLocaleLowerCase("he");
    if (!label || seen.has(key)) continue;
    seen.add(key);
    labels.push(label);
    if (labels.length === 4) break;
  }
  return labels;
}

function objects(value: unknown, limit: number) {
  if (!Array.isArray(value)) return [];
  return value.slice(0, limit).flatMap((item) => {
    const row = record(item);
    return row ? [row] : [];
  });
}

function record(value: unknown) {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function line(value: unknown, max: number) {
  return text(value).replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);
}

function panelLinks(item: Record<string, unknown>) {
  const listed = Array.isArray(item.links) ? item.links.flatMap((entry) => {
    const link = panelLink(entry);
    return link ? [link] : [];
  }) : [];
  const legacy = panelLink(item.link);
  const source = listed.length ? listed : legacy ? [legacy] : [];
  const seen = new Set<string>();
  const links: { kind: "url" | "article"; label: string; href: string }[] = [];
  for (const link of source) {
    const key = `${link.kind}:${link.href}`;
    if (seen.has(key)) continue;
    seen.add(key);
    links.push(link);
    if (links.length === 6) break;
  }
  return links;
}

function panelLink(value: unknown) {
  const row = record(value);
  if (!row) return null;
  const label = text(row.label).trim().slice(0, 120);
  const href = text(row.href).trim().slice(0, 300);
  if (!label || !href || href.includes("..")) return null;
  if (row.kind === "article" && /^\/articles\/[a-z0-9-]+$/.test(href)) return { kind: "article" as const, label, href };
  if (row.kind === "url" && (/^https:\/\/\S+$/i.test(href) || /^\/[^/\s]/.test(href))) return { kind: "url" as const, label, href };
  return null;
}

function money(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function whole(value: unknown) {
  const number = money(value);
  return number == null ? 0 : Math.max(0, Math.trunc(number));
}
