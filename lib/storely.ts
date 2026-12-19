import { NextResponse, type NextRequest } from "next/server";

const ALLOWED_HOSTS = new Set(["oli-eosin.vercel.app", "olisafecare.com"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);
const LOCAL_STORE_HOST = "oli-eosin.vercel.app";
export const VISITOR_COOKIE = "storely_visitor";
const VISITOR_KEY = /^[A-Za-z0-9_-]{16,80}$/;

export function visitorCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}

export function validVisitorKey(value: string | undefined | null): value is string {
  return !!value && VISITOR_KEY.test(value);
}

export function createVisitorKey(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

const EVENTS = ["page_view", "product_view", "add_to_cart", "begin_checkout", "purchase"] as const;
export type StorefrontEventName = (typeof EVENTS)[number];

type StorefrontEvent = {
  eventName: StorefrontEventName;
  hostname: string;
  visitorKey: string;
  path: string;
  country: string;
  city: string;
  amount?: number;
};

export function requestHostname(hostHeader: string | null): string {
  const host = hostHeader?.split(",")[0]?.trim().toLowerCase() ?? "";
  return host.replace(/:\d+$/, "");
}

export function storefrontHostname(hostHeader: string | null): string {
  const hostname = requestHostname(hostHeader);
  if (hostname === "www.olisafecare.com" || hostname === "olisafecare.com") return "olisafecare.com";
  if (ALLOWED_HOSTS.has(hostname)) return hostname;
  if (LOCAL_HOSTS.has(hostname)) return LOCAL_STORE_HOST;
  return "";
}

export function isStorelyHost(hostname: string): boolean {
  return ALLOWED_HOSTS.has(hostname);
}

function isPrefetch(request: NextRequest): boolean {
  if (request.headers.get("next-router-prefetch") === "1") return true;
  if (request.headers.get("x-middleware-prefetch") === "1") return true;
  const purpose = `${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`;
  return purpose.includes("prefetch");
}

export function ensureVisitor(request: NextRequest): { key: string; isNew: boolean } {
  const current = request.cookies.get(VISITOR_COOKIE)?.value;
  if (validVisitorKey(current)) return { key: current, isNew: false };
  const key = createVisitorKey();
  request.cookies.set(VISITOR_COOKIE, key);
  request.headers.set("x-storely-visitor", key);
  return { key, isNew: true };
}

function placeName(value: string | null): string {
  const raw = value?.trim() ?? "";
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function eventBody(event: StorefrontEvent, trackingKey: string): Record<string, string | number> {
  const body: Record<string, string | number> = {
    tracking_key: trackingKey,
    hostname: event.hostname,
    visitor_key: event.visitorKey,
    event_name: event.eventName,
    path: event.path.split("?")[0]?.split("#")[0] || "/",
    country: event.country,
    city: event.city,
  };
  if (event.eventName === "purchase" && Number.isFinite(event.amount)) {
    body.amount = event.amount as number;
  }
  return body;
}

function storelyConfig(event: StorefrontEvent): { url: string; publishableKey: string; trackingKey: string } | null {
  const missing = (
    [
      ["STORELY_SUPABASE_URL", process.env.STORELY_SUPABASE_URL],
      ["STORELY_PUBLISHABLE_KEY", process.env.STORELY_PUBLISHABLE_KEY],
      ["STORELY_TRACKING_KEY", process.env.STORELY_TRACKING_KEY],
    ] as const
  ).filter(([, value]) => !value?.trim()).map(([name]) => name);
  if (missing.length) {
    console.error(`Storely ${event.eventName} was not sent: missing ${missing.join(", ")}`);
    return null;
  }
  if (!isStorelyHost(event.hostname)) {
    console.error(`Storely ${event.eventName} was not sent: host "${event.hostname || "(empty)"}" is not an Oli host`);
    return null;
  }
  if (!validVisitorKey(event.visitorKey)) {
    console.error(`Storely ${event.eventName} was not sent: visitor_key is missing or invalid`);
    return null;
  }
  return {
    url: process.env.STORELY_SUPABASE_URL!.replace(/\/$/, ""),
    publishableKey: process.env.STORELY_PUBLISHABLE_KEY!,
    trackingKey: process.env.STORELY_TRACKING_KEY!,
  };
}

export async function recordStorefrontEvent(event: StorefrontEvent): Promise<void> {
  const hostname = storefrontHostname(event.hostname);
  const config = storelyConfig({ ...event, hostname });
  if (!config || !EVENTS.includes(event.eventName)) return;
  event = { ...event, hostname };

  const response = await fetch(`${config.url}/rest/v1/rpc/record_storefront_event`, {
    method: "POST",
    headers: {
      apikey: config.publishableKey,
      authorization: `Bearer ${config.publishableKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(eventBody(event, config.trackingKey)),
    signal: AbortSignal.timeout(2000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    console.error("Storely event was not recorded", response.status, detail.slice(0, 200));
  }
}

export async function trackPageView(request: NextRequest, response: NextResponse): Promise<void> {
  if (request.method !== "GET" || isPrefetch(request)) return;
  if (response.status >= 300 && response.status < 400) return;
  // A full document render records the visit next to the catalog load.
  if (request.headers.get("rsc") !== "1") return;

  const hostname = requestHostname(request.headers.get("host"));
  const visitor = ensureVisitor(request);
  if (visitor.isNew) response.cookies.set(VISITOR_COOKIE, visitor.key, visitorCookieOptions());

  const country = placeName(request.headers.get("x-vercel-ip-country"));
  const city = placeName(request.headers.get("x-vercel-ip-city"));
  const path = request.nextUrl.pathname;
  try {
    await recordStorefrontEvent({
      eventName: "page_view",
      hostname,
      visitorKey: visitor.key,
      path,
      country,
      city,
    });
    if (path === "/checkout") {
      await recordStorefrontEvent({
        eventName: "begin_checkout",
        hostname,
        visitorKey: visitor.key,
        path,
        country,
        city,
      });
    }
  } catch (error) {
    console.error("Storely event failed", error instanceof Error ? error.name : "Error");
  }
}
