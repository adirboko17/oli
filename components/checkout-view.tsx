"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import CheckoutDetails, { type CheckoutPayload } from "@/components/CheckoutDetails";
import { useSite } from "@/components/site";
import { readUser, saveOrder, useOliUser } from "@/lib/account-session";
import { catalogLineSale, findCartProduct } from "@/lib/catalog-model";
import { metaTrack } from "@/lib/meta-pixel";
import { FF, fmt } from "@/lib/format";
import { oliminiBundleOffer } from "@/lib/olimini-kits";
import { isGiftLineId, isPickupZone, type ShippingChoice } from "@/lib/shipping";

export type RecoveredCheckout = {
  lines: { id: string; name: string; sub: string; price: number; image: string | null; qty: number }[];
  customer: { name: string; phone: string; email: string; city: string; street: string; zip: string } | null;
};

export function CheckoutView({ shippingMethods, currency, recovered = null }: { shippingMethods: ShippingChoice[]; currency: string; recovered?: RecoveredCheckout | null }) {
  const site = useSite();
  const user = useOliUser();
  const restored = useRef(false);
  const [done, setDone] = useState(false);
  const [paid, setPaid] = useState(0);
  const [orderNumber, setOrderNumber] = useState("");
  const [issued, setIssued] = useState<{ code: string; amount: number }[]>([]);
  const [sentTo, setSentTo] = useState("");
  const [shippedPhysical, setShippedPhysical] = useState(false);

  const items = useMemo(() => {
    const source = site.items.length ? site.items : (recovered?.lines ?? []);
    return source.map((item) => {
      const sale = catalogLineSale(site.products, item.id);
      return {
        id: item.id,
        name: item.name,
        sub: item.sub,
        price: item.price,
        qty: item.qty,
        image: item.image || "",
        ...(sale ? { was: sale.was, saleBadge: sale.badge } : {}),
      };
    });
  }, [site.items, site.products, recovered]);

  useLayoutEffect(() => {
    if (restored.current || !recovered?.lines.length) return;
    restored.current = true;
    site.replaceCart(recovered.lines.map((line) => ({
      id: line.id,
      name: line.name,
      sub: line.sub,
      price: line.price,
      image: line.image,
      qty: line.qty,
    })));
  }, [recovered, site]);

  const initiated = useRef(false);
  useEffect(() => {
    if (initiated.current || !items.length) return;
    initiated.current = true;
    metaTrack("InitiateCheckout", {
      value: items.reduce((sum, item) => sum + item.price * item.qty, 0),
      contentIds: items.map((item) => findCartProduct(site.products, item.id)?.id ?? item.id),
      numItems: items.reduce((sum, item) => sum + item.qty, 0),
    });
  }, [items, site.products]);

  const profile = useMemo(() => (
    user
      ? { name: user.name, phone: user.phone, email: user.email, city: user.city, street: user.addr }
      : recovered?.customer ?? null
  ), [user, recovered]);

  async function onPay(data: CheckoutPayload) {
    const res = await fetch("/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: items.map((item) => ({ id: item.id, qty: item.qty })),
        shippingName: data.shippingName,
        coupon: data.coupon,
        giftCard: data.giftCard,
        name: data.name,
        phone: data.phone,
        email: data.email,
        city: data.city,
        street: [
          data.gift ? `מתנה ל${data.gift.name} (${[data.gift.phone, data.gift.email].filter(Boolean).join(", ")})` : "",
          data.street,
          data.apt && `דירה ${data.apt}`,
          data.floor && `קומה ${data.floor}`,
          data.gift?.message && `ברכה: ${data.gift.message}`,
        ].filter(Boolean).join(", "),
        zip: data.zip,
        notes: data.notes,
        gift: data.gift,
        pregnancyWeek: data.pregnancyWeek,
        babyBirth: data.babyBirth,
        heard: data.heard,
        heardOther: data.heardOther,
        newsletter: data.newsletter,
      }),
    });
    const body = await res.json().catch(() => null) as {
      ok?: boolean;
      url?: string;
      orderId?: string;
      orderNumber?: string;
      subtotal?: number;
      shipping?: number;
      total?: number;
      lines?: { id: string; qty: number; price: number }[];
      issued?: { code: string; amount: number }[];
      emailed?: boolean;
      message?: string;
    } | null;
    const paymentUrl = typeof body?.url === "string" ? body.url : "";
    if (res.ok && body?.ok && paymentUrl.startsWith("https://pay.hyp.co.il/p/?")) {
      window.location.assign(paymentUrl);
      return;
    }
    const number = body?.orderNumber || body?.orderId;
    if (!res.ok || !body?.ok || body.total == null || !number) throw new Error(body?.message || "order");
    const digitalOrder = items.every((item) => isGiftLineId(item.id));
    const physicalOrder = items.some((item) => !isGiftLineId(item.id));
    const account = readUser();
    if (account) {
      const prices = new Map((body.lines ?? []).map((line) => [line.id, line.price]));
      const place = digitalOrder
        ? "משלוח דיגיטלי"
        : [
            data.shippingName,
            !isPickupZone(data.zone) ? data.street : "",
            data.apt && "דירה " + data.apt,
            data.floor && "קומה " + data.floor,
            data.city,
          ].filter(Boolean).join(", ");
      const addr = data.gift ? ["מתנה · " + data.gift.name, data.gift.email, place].filter(Boolean).join(" · ") : place;
      saveOrder(account.phone, {
        id: number,
        no: number,
        date: new Date().toLocaleDateString("he-IL"),
        status: "new",
        lines: items.map((item) => ({ id: item.id, name: item.name, sub: item.sub, qty: item.qty, price: prices.get(item.id) ?? item.price, image: item.image || null })),
        subtotal: body.subtotal ?? body.total,
        ship: digitalOrder ? 0 : (body.shipping ?? 0),
        addr: addr || "הכתובת מהחשבון",
      });
    }
    setPaid(body.total);
    setOrderNumber(number);
    setIssued(body.issued ?? []);
    setSentTo(body.emailed ? (data.gift?.name || data.email) : "");
    setShippedPhysical(physicalOrder && !digitalOrder);
    setDone(true);
    site.clearCart();
  }

  if (done) {
    return (
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "clamp(28px,6vw,56px) clamp(16px,4.5vw,32px) 72px", display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, letterSpacing: ".14em", color: "#A85A3A", fontWeight: 600 }}>תשלום</span>
          <h1 style={{ fontFamily: FF, fontWeight: 500, fontSize: "clamp(32px,6vw,48px)", letterSpacing: "-.02em" }}>ההזמנה הושלמה</h1>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <p style={{ fontSize: 17, lineHeight: 1.6, color: "#5E4844" }}>קיבלנו את ההזמנה. מספר ההזמנה הוא {orderNumber}. הסכום שנרשם הוא {fmt(paid)}.</p>
          {shippedPhysical && <p style={{ fontSize: 16, lineHeight: 1.5, color: "#3A2826" }}>המוצר הפיזי יישלח לכתובת שמילאת בקופה.</p>}
          {issued.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ fontSize: 16, lineHeight: 1.5, color: "#3A2826" }}>{sentTo ? `שלחנו את כרטיס המתנה למייל של ${sentTo}.` : "הקוד של כרטיס המתנה מוכן. אפשר להעתיק אותו ולשלוח למי שמקבלת."}</p>
              {issued.map((card) => (
                <div key={card.code} dir="ltr" style={{ display: "flex", justifyContent: "space-between", gap: 16, background: "#FFFFFF", border: "1px solid #E7D5C9", borderRadius: 16, padding: "14px 18px", fontFamily: "ui-monospace, monospace", fontSize: 18 }}>
                  <span>{card.code}</span>
                  <span>{fmt(card.amount)}</span>
                </div>
              ))}
            </div>
          )}
          <Link href="/" style={{ alignSelf: "flex-start", background: "#3A2826", color: "#FBF5EF", borderRadius: 999, padding: "14px 26px", fontWeight: 600 }}>חזרה לחנות</Link>
        </div>
      </main>
    );
  }

  return (
    <CheckoutDetails
      items={items}
      shippingMethods={shippingMethods}
      currency={currency}
      user={profile}
      onEditCart={site.openCart}
      onLogin={site.openAccount}
      onAddGift={(gift) => site.add({ id: gift.id, name: gift.name, sub: gift.sub, price: gift.price, image: gift.image || null }, gift.qty, true)}
      bundleSavings={oliminiBundleOffer(site.products, site.collections, items).amount}
      freeShippingFrom={site.freeShippingFrom}
      onPay={onPay}
    />
  );
}
