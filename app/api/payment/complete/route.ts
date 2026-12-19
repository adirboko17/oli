import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { finishPaidCheckout } from "@/lib/checkout-finish";
import { CHECKOUT_COOKIE, readPendingCheckout } from "@/lib/checkout-pending";
import { clientIp } from "@/lib/meta-events";
import { VISITOR_COOKIE } from "@/lib/storely";
import { completePayment, recordMetaEvent } from "@/lib/storely-shop";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query || query.length > 8000) {
    return NextResponse.json({ ok: false, reason: "אישור התשלום לא תקין" }, { status: 400 });
  }
  const result = await completePayment(request.headers.get("host"), query);
  if (!result.ok) return NextResponse.json(result, { status: 400 });

  const jar = await cookies();
  const pending = readPendingCheckout(jar.get(CHECKOUT_COOKIE)?.value);
  const emailed = pending
    ? await finishPaidCheckout({
        hostHeader: request.headers.get("host"),
        orderNumber: result.orderNumber,
        total: result.total,
        issued: result.issued,
        pending,
        buyerEmail: result.email || pending.email,
      })
    : false;

  const metaEventId = `Purchase.order-${String(result.orderNumber).replace(/[^A-Za-z0-9_.:-]/g, "")}`;
  const origin = request.headers.get("origin") || `https://${request.headers.get("host") ?? ""}`;
  await recordMetaEvent({
    hostHeader: request.headers.get("host"),
    eventName: "Purchase",
    eventId: metaEventId,
    url: `${origin}/checkout/return`,
    ip: clientIp(request.headers),
    userAgent: request.headers.get("user-agent") ?? "",
    fbp: jar.get("_fbp")?.value ?? "",
    fbc: jar.get("_fbc")?.value ?? "",
    externalId: result.visitorKey || jar.get(VISITOR_COOKIE)?.value || "",
    value: result.total,
    email: result.email || pending?.email || "",
    firstName: pending?.name || "",
  }).catch(() => false);

  const response = NextResponse.json({
    metaEventId,
    ok: true,
    orderNumber: result.orderNumber,
    total: result.total,
    discount: result.discount,
    shipping: result.shipping,
    shippingName: result.shippingName,
    email: result.email || pending?.email || "",
    lines: result.lines,
    issued: result.issued,
    emailed,
    giftName: pending?.gift?.name || "",
  });
  if (pending) response.cookies.set(CHECKOUT_COOKIE, "", { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: 0 });
  return response;
}
