"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSite } from "@/components/site";
import { readUser, saveOrder } from "@/lib/account-session";
import { FF, fmt } from "@/lib/format";
import { isGiftLineId } from "@/lib/shipping";
import { metaTrack } from "@/lib/meta-pixel";

type Issued = { code: string; amount: number };

type Receipt = {
  orderNumber: string;
  total: number;
  email: string;
  issued: Issued[];
  emailed: boolean;
  giftName: string;
  physical: boolean;
};

function moneyOf(value: unknown) {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) ? Math.round(number * 100) / 100 : 0;
}

function readStoredCart() {
  try {
    const raw = localStorage.getItem("oli-cart");
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as { id?: unknown; name?: unknown; sub?: unknown; price?: unknown; image?: unknown; qty?: unknown };
      const qty = Number(row.qty);
      const price = Number(row.price);
      if (typeof row.id !== "string" || !row.id || typeof row.name !== "string" || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price)) return [];
      return [{ id: row.id, name: row.name, sub: typeof row.sub === "string" ? row.sub : "", price, image: typeof row.image === "string" ? row.image : null, qty }];
    });
  } catch {
    return [];
  }
}

export function PaymentReturn() {
  const started = useRef(false);
  const site = useSite();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [reason, setReason] = useState("");
  const [received, setReceived] = useState(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const query = window.location.search.startsWith("?") ? window.location.search.slice(1) : window.location.search;
    if (!query) {
      setReason("לא התקבל אישור תשלום.");
      return;
    }
    const cart = site.items.length ? site.items : readStoredCart();
    void fetch("/api/payment/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query }),
    })
      .then(async (response) => {
        const body = await response.json().catch(() => null) as {
          ok?: boolean;
          orderNumber?: string | number;
          total?: number;
          shipping?: number;
          email?: string;
          issued?: Issued[];
          emailed?: boolean;
          giftName?: string;
          metaEventId?: string;
          reason?: string;
          received?: boolean;
        } | null;
        const number = body?.orderNumber == null ? "" : String(body.orderNumber).trim();
        if (!response.ok || !body?.ok || !number) {
          setReceived(body?.received === true);
          setReason(typeof body?.reason === "string" ? body.reason : "לא הצלחנו לאשר את התשלום.");
          return;
        }
        const physical = cart.some((item) => !isGiftLineId(item.id));
        if (typeof body.metaEventId === "string") {
          metaTrack("Purchase", { value: moneyOf(body.total), contentIds: cart.map((item) => item.id), numItems: cart.reduce((sum, item) => sum + item.qty, 0) }, { eventId: body.metaEventId, browserOnly: true });
        }
        const account = readUser();
        if (account && cart.length) {
          saveOrder(account.phone, {
            id: number,
            no: number,
            date: new Date().toLocaleDateString("he-IL"),
            status: "new",
            lines: cart.map((item) => ({ id: item.id, name: item.name, sub: item.sub, qty: item.qty, price: item.price, image: item.image })),
            subtotal: moneyOf(body.total),
            ship: physical ? moneyOf(body.shipping) : 0,
            addr: "הכתובת מהקופה",
          });
        }
        try { localStorage.setItem("oli-cart", "[]"); } catch { /* the cart still clears in memory */ }
        site.clearCart();
        setReceipt({
          orderNumber: number,
          total: moneyOf(body.total),
          email: typeof body.email === "string" ? body.email : "",
          issued: Array.isArray(body.issued) ? body.issued : [],
          emailed: body.emailed === true,
          giftName: typeof body.giftName === "string" ? body.giftName : "",
          physical,
        });
      })
      .catch(() => {
        const approved = new URLSearchParams(query).get("CCode")?.trim() === "0";
        setReceived(approved);
        setReason(approved
          ? "התשלום התקבל אבל עדיין לא אושר אצלנו. אין צורך לשלם שוב, רענני את העמוד או חכי שניצור איתך קשר."
          : "לא התקבל אישור מהשרת. רענני את העמוד לפני ניסיון נוסף.");
      });
  }, [site]);

  if (receipt) {
    const sentTo = receipt.emailed ? (receipt.giftName || receipt.email) : "";
    return (
      <main style={{ maxWidth: 720, margin: "0 auto", padding: "clamp(28px,6vw,56px) clamp(16px,4.5vw,32px) 72px", display: "flex", flexDirection: "column", gap: 28 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <span style={{ fontSize: 13, letterSpacing: ".14em", color: "#A85A3A", fontWeight: 600 }}>תשלום</span>
          <h1 style={{ fontFamily: FF, fontWeight: 500, fontSize: "clamp(32px,6vw,48px)", letterSpacing: "-.02em" }}>ההזמנה הושלמה</h1>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <p style={{ fontSize: 17, lineHeight: 1.6, color: "#5E4844" }}>קיבלנו את ההזמנה. מספר ההזמנה הוא {receipt.orderNumber}. הסכום שנרשם הוא {fmt(receipt.total)}.</p>
          {receipt.physical && <p style={{ fontSize: 16, lineHeight: 1.5, color: "#3A2826" }}>המוצר הפיזי יישלח לכתובת שמילאת בקופה.</p>}
          {receipt.issued.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <p style={{ fontSize: 16, lineHeight: 1.5, color: "#3A2826" }}>{sentTo ? `שלחנו את כרטיס המתנה למייל של ${sentTo}.` : "הקוד של כרטיס המתנה מוכן. אפשר להעתיק אותו ולשלוח למי שמקבלת."}</p>
              {receipt.issued.map((card) => (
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
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "clamp(28px,6vw,56px) clamp(16px,4.5vw,32px) 72px", display: "flex", flexDirection: "column", gap: 16 }}>
      <span style={{ fontSize: 13, letterSpacing: ".14em", color: "#A85A3A", fontWeight: 600 }}>תשלום</span>
      <h1 style={{ fontFamily: FF, fontWeight: 500, fontSize: "clamp(32px,6vw,48px)", letterSpacing: "-.02em" }}>{received ? "התשלום התקבל" : reason ? "התשלום לא הושלם" : "מאשרים את התשלום"}</h1>
      <p style={{ fontSize: 17, lineHeight: 1.6, color: "#5E4844" }}>{reason || "רק עוד רגע, בודקים את האישור מול חברת הסליקה."}</p>
      {received ? <Link href="/" style={{ alignSelf: "flex-start", background: "#3A2826", color: "#FBF5EF", borderRadius: 999, padding: "14px 26px", fontWeight: 600 }}>חזרה לחנות</Link> : null}
      {reason && !received ? <Link href="/checkout" style={{ alignSelf: "flex-start", background: "#3A2826", color: "#FBF5EF", borderRadius: 999, padding: "14px 26px", fontWeight: 600 }}>חזרה להזמנה</Link> : null}
    </main>
  );
}
