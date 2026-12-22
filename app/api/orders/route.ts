import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { loadPublicCatalog } from "@/lib/catalog";
import { finishPaidCheckout } from "@/lib/checkout-finish";
import { CHECKOUT_COOKIE, checkoutCookieOptions, type PendingCheckout } from "@/lib/checkout-pending";
import { isGiftLine, resolvePrice, storefrontLines } from "@/lib/checkout-lines";
import { quoteWithKit } from "@/lib/kit-quote";
import { moneyRound } from "@/lib/olimini-kits";
import { isPickupZone } from "@/lib/shipping";
import { createVisitorKey, validVisitorKey, VISITOR_COOKIE, visitorCookieOptions } from "@/lib/storely";
import { beginPayment, loadShopShipping } from "@/lib/storely-shop";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^05\d{8}$/;
const HEARD = new Set(["שמעתי מחברה", "רשתות חברתיות", "גוגל", "דרך הפודקאסט", "דולה/אשת מקצוע", "אחר"]);

function giftRecipient(value: unknown) {
  if (!value || typeof value !== "object") return null;
  const gift = value as Record<string, unknown>;
  const name = typeof gift.name === "string" ? gift.name.trim() : "";
  const email = typeof gift.email === "string" ? gift.email.trim() : "";
  const phone = typeof gift.phone === "string" ? gift.phone.replace(/\D/g, "") : "";
  const message = typeof gift.message === "string" ? gift.message.trim().slice(0, 500) : "";
  // No email for a physical-only gift: its greeting goes in the parcel.
  if (!name || (email && !EMAIL_RE.test(email))) return null;
  return { name, email, phone, message };
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const shippingName = typeof body?.shippingName === "string" ? body.shippingName.trim() : "";
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const phone = typeof body?.phone === "string" ? body.phone.replace(/\D/g, "") : "";
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const city = typeof body?.city === "string" ? body.city.trim() : "";
  const street = typeof body?.street === "string" ? body.street.trim() : "";
  const zip = typeof body?.zip === "string" ? body.zip.trim() : "";
  const notes = typeof body?.notes === "string" ? body.notes.trim().slice(0, 2000) : "";
  const rawItems = Array.isArray(body?.items) ? body.items : [];
  const recipient = giftRecipient(body?.gift);
  if (!name || !PHONE_RE.test(phone) || !EMAIL_RE.test(email)) {
    return NextResponse.json({ ok: false, error: "missing" }, { status: 400 });
  }

  const qtyById = new Map<string, number>();
  for (const item of rawItems) {
    const id = typeof item?.id === "string" ? item.id : "";
    const qty = item?.qty;
    if (!id || !Number.isInteger(qty) || qty < 1 || qty > 99) {
      return NextResponse.json({ ok: false, error: "items" }, { status: 400 });
    }
    qtyById.set(id, (qtyById.get(id) ?? 0) + qty);
  }
  if (!qtyById.size) return NextResponse.json({ ok: false, error: "empty" }, { status: 400 });

  const catalog = await loadPublicCatalog();
  if (catalog.status !== "ready") return NextResponse.json({ ok: false, error: "catalog" }, { status: 503 });

  const lines: { id: string; qty: number; price: number }[] = [];
  const purchases: number[] = [];
  for (const [id, qty] of qtyById) {
    const price = resolvePrice(catalog.catalog.products, id);
    if (price == null || price < 0) return NextResponse.json({ ok: false, error: "price" }, { status: 400 });
    lines.push({ id, qty, price });
    if (isGiftLine(id)) {
      for (let copy = 0; copy < qty; copy += 1) purchases.push(price);
    }
  }

  const coupon = typeof body?.coupon === "string" ? body.coupon.trim() : "";
  const giftCode = typeof body?.giftCard === "string" ? body.giftCard.trim() : "";
  const weekValue = typeof body?.pregnancyWeek === "number" ? body.pregnancyWeek : Number(body?.pregnancyWeek);
  const pregnancyWeek = Number.isInteger(weekValue) && weekValue >= 1 && weekValue <= 42 ? weekValue : null;
  const babyBirth = typeof body?.babyBirth === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.babyBirth) ? body.babyBirth : "";
  const heard = typeof body?.heard === "string" && HEARD.has(body.heard) ? body.heard : "";
  const heardDetail = heard === "אחר" && typeof body?.heardOther === "string" ? body.heardOther.trim().slice(0, 200) : "";
  const marketingConsent = body?.newsletter === true;
  const pending: PendingCheckout = {
    pregnancyWeek,
    babyBirth,
    heard,
    heardDetail,
    marketingConsent,
    name,
    email,
    gift: recipient,
  };

  const digital = lines.every((line) => isGiftLine(line.id));
  if (digital && coupon) {
    return NextResponse.json({ ok: false, error: "quote", message: "קוד ההנחה לא חל על כרטיס מתנה" }, { status: 400 });
  }
  const shop = await loadShopShipping(request.headers.get("host"));
  const choice = shop.methods.find((method) => method.name === shippingName) ?? null;
  if (!digital && !choice) return NextResponse.json({ ok: false, error: "shipping", message: "אפשרות המשלוח לא זמינה" }, { status: 400 });
  if (!digital && choice && (!city || (!isPickupZone(choice.zone) && !street))) {
    return NextResponse.json({ ok: false, error: "missing" }, { status: 400 });
  }

  let payLines: { variantId: string; quantity: number; bundle?: boolean; bundleQty?: number }[] = [];
  let payCode = coupon;
  if (!digital && choice) {
    const quotedLines = storefrontLines(catalog.catalog.products, lines);
    if (!quotedLines.ok) return NextResponse.json({ ok: false, error: "price", message: "המוצר לא זמין להזמנה" }, { status: 400 });
    const { quoted, payCode: settledCode } = await quoteWithKit({
      products: catalog.catalog.products,
      collections: catalog.catalog.collections,
      items: lines,
      hostHeader: request.headers.get("host"),
      shippingName: choice.name,
      lines: quotedLines.lines,
      code: coupon,
      customerEmail: email,
      giftCode,
    });
    if (!quoted.ok) return NextResponse.json({ ok: false, error: "quote", message: quoted.reason }, { status: 400 });
    payLines = quoted.lines;
    payCode = settledCode;
  }

  const jar = await cookies();
  const current = jar.get(VISITOR_COOKIE)?.value;
  const visitorKey = validVisitorKey(current) ? current : createVisitorKey();
  const started = await beginPayment(request.headers.get("host"), {
    visitorKey,
    name,
    email,
    phone,
    street,
    city,
    zip,
    notes,
    pregnancyWeek,
    babyBirth,
    heard,
    heardDetail,
    marketingConsent,
    shippingName: digital ? "" : (choice?.name ?? ""),
    code: payCode,
    giftCode,
    lines: payLines,
    giftPurchases: purchases,
  });
  if (!started.ok) return NextResponse.json({ ok: false, error: "order", message: started.reason }, { status: 400 });

  const response = "url" in started
    ? NextResponse.json({ ok: true, url: started.url })
    : NextResponse.json({
        ok: true,
        orderNumber: started.orderNumber,
        total: started.total,
        issued: started.issued,
        emailed: await finishPaidCheckout({
          hostHeader: request.headers.get("host"),
          orderNumber: started.orderNumber,
          total: started.total || moneyRound(purchases.reduce((sum, amount) => sum + amount, 0)),
          issued: started.issued,
          pending,
          buyerEmail: email,
        }),
        subtotal: started.total,
        shipping: 0,
        discount: 0,
        gift: 0,
      });

  if (!validVisitorKey(current)) response.cookies.set(VISITOR_COOKIE, visitorKey, visitorCookieOptions());
  if ("url" in started) response.cookies.set(CHECKOUT_COOKIE, JSON.stringify(pending), checkoutCookieOptions());
  return response;
}
