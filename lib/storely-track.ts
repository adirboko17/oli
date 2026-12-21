import "server-only";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import {
  VISITOR_COOKIE,
  createVisitorKey,
  recordStorefrontEvent,
  requestHostname,
  validVisitorKey,
  visitorCookieOptions,
  type StorefrontEventName,
} from "@/lib/storely";

function decodePath(value: string | null) {
  if (!value) return "";
  try {
    return decodeURI(value);
  } catch {
    return value;
  }
}

function requestPath(headerList: Headers, fallback: string) {
  const nextUrl = headerList.get("next-url")?.split("?")[0]?.split("#")[0];
  if (nextUrl) return nextUrl || fallback;
  const referer = headerList.get("referer");
  if (referer) {
    try {
      return new URL(referer).pathname || fallback;
    } catch {
      return fallback;
    }
  }
  return fallback;
}

const BOT_AGENT =
  /bot|crawl|spider|slurp|scrap|externalhit|externalagent|facebookcatalog|headless|lighthouse|pagespeed|preview|monitor|uptime|python|curl|wget|axios|node-fetch|undici|go-http|java\/|okhttp|httpclient|libwww|phantom|selenium|puppeteer|playwright/i;

export function isBotAgent(agent: string | null) {
  return !agent || !agent.includes("Mozilla/") || BOT_AGENT.test(agent);
}

export async function trackBrowserPageView(rawPath: string) {
  const headerList = await headers();
  if (isBotAgent(headerList.get("user-agent"))) return;
  const visitorKey = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!validVisitorKey(visitorKey)) return;

  const hostname = requestHostname(headerList.get("host"));
  const path = (decodePath(rawPath.split("?")[0]?.split("#")[0] ?? "") || "/").slice(0, 300);
  const country = place(headerList.get("x-vercel-ip-country"));
  const city = place(headerList.get("x-vercel-ip-city"));

  after(() =>
    recordStorefrontEvent({ eventName: "page_view", hostname, visitorKey, path, country, city })
      .then(() => {
        if (path !== "/checkout") return;
        return recordStorefrontEvent({ eventName: "begin_checkout", hostname, visitorKey, path, country, city });
      })
      .catch((error) => {
        console.error("Storely event failed", error instanceof Error ? error.name : "Error");
      }),
  );
}

export async function trackVisitorEvent(eventName: StorefrontEventName, path?: string, amount?: number) {
  const headerList = await headers();
  const hostname = requestHostname(headerList.get("host"));

  const jar = await cookies();
  let visitorKey = jar.get(VISITOR_COOKIE)?.value;
  if (!validVisitorKey(visitorKey)) {
    visitorKey = createVisitorKey();
    jar.set(VISITOR_COOKIE, visitorKey, visitorCookieOptions());
  }

  try {
    await recordStorefrontEvent({
      eventName,
      hostname,
      visitorKey,
      path: path || requestPath(headerList, "/"),
      country: place(headerList.get("x-vercel-ip-country")),
      city: place(headerList.get("x-vercel-ip-city")),
      amount,
    });
  } catch (error) {
    console.error("Storely event failed", error instanceof Error ? error.name : "Error");
  }
}

function place(value: string | null) {
  const raw = value?.trim() ?? "";
  if (!raw) return "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}
