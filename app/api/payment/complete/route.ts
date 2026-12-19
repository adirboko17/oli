import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { finishPaidCheckout } from "@/lib/checkout-finish";
import { CHECKOUT_COOKIE, readPendingCheckout } from "@/lib/checkout-pending";
import { completePayment } from "@/lib/storely-shop";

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

  const response = NextResponse.json({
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
