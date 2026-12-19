import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { clientIp, META_EVENT_ID, type MetaEventName } from "@/lib/meta-events";
import { recordMetaEvent } from "@/lib/storely-shop";
import { VISITOR_COOKIE } from "@/lib/storely";

const BROWSER_EVENTS: MetaEventName[] = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout"];

export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as {
    name?: unknown;
    eventId?: unknown;
    url?: unknown;
    value?: unknown;
    contentIds?: unknown;
  } | null;
  const name = typeof body?.name === "string" ? body.name as MetaEventName : null;
  const eventId = typeof body?.eventId === "string" ? body.eventId : "";
  const url = typeof body?.url === "string" ? body.url.slice(0, 500) : "";
  if (!name || !BROWSER_EVENTS.includes(name) || !META_EVENT_ID.test(eventId) || !url.startsWith("https://")) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const value = typeof body?.value === "number" && Number.isFinite(body.value) ? body.value : null;
  const contentIds = Array.isArray(body?.contentIds)
    ? body.contentIds.filter((id): id is string => typeof id === "string" && id.length > 0).slice(0, 50)
    : [];
  const jar = await cookies();
  const ok = await recordMetaEvent({
    hostHeader: request.headers.get("host"),
    eventName: name,
    eventId,
    url,
    ip: clientIp(request.headers),
    userAgent: request.headers.get("user-agent") ?? "",
    fbp: jar.get("_fbp")?.value ?? "",
    fbc: jar.get("_fbc")?.value ?? "",
    externalId: jar.get(VISITOR_COOKIE)?.value ?? "",
    value,
    contentIds,
  });
  return NextResponse.json({ ok });
}
