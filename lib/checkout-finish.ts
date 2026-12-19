import "server-only";
import { sendGiftCardEmail } from "@/lib/gift-card-mail";
import { trackPurchase } from "@/lib/storely-actions";
import { storefrontHost } from "@/lib/storely-shop";
import type { PendingCheckout } from "@/lib/checkout-pending";

export async function recordCheckoutAnswers(hostHeader: string | null, orderNumber: string, pending: PendingCheckout | null) {
  if (!pending || !orderNumber) return;
  const url = process.env.STORELY_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.STORELY_PUBLISHABLE_KEY?.trim();
  const trackingKey = process.env.STORELY_TRACKING_KEY?.trim();
  if (!url || !key || !trackingKey) return;
  try {
    const response = await fetch(`${url}/rest/v1/rpc/record_storefront_checkout`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        tracking_key: trackingKey,
        hostname: await storefrontHost(hostHeader),
        order_number: orderNumber,
        pregnancy_week: pending.pregnancyWeek,
        baby_birth: pending.babyBirth || null,
        heard: pending.heard,
        heard_detail: pending.heardDetail,
        marketing_consent: pending.marketingConsent,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) console.error("checkout answers were not saved", response.status);
  } catch {
    console.error("checkout answers were not saved");
  }
}

export async function finishPaidCheckout(input: {
  hostHeader: string | null;
  orderNumber: string;
  total: number;
  issued: { code: string; amount: number }[];
  pending: PendingCheckout | null;
  buyerEmail: string;
}) {
  await recordCheckoutAnswers(input.hostHeader, input.orderNumber, input.pending);
  try {
    await trackPurchase(input.total);
  } catch (error) {
    console.error("purchase event failed", error instanceof Error ? error.name : "Error");
  }
  if (!input.issued.length) return false;
  const gift = input.pending?.gift;
  return sendGiftCardEmail({
    to: gift?.email || input.pending?.email || input.buyerEmail,
    recipientName: gift?.name || input.pending?.name || "",
    senderName: gift ? (input.pending?.name || "") : "",
    message: gift?.message ?? "",
    cards: input.issued,
  });
}
