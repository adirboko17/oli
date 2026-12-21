export type ShippingChoice = {
  name: string;
  price: number;
  zone: string;
};

export function isGiftLineId(id: string) {
  return id.startsWith("oli-gift:") || id.includes(":gift:");
}

/** How much is left until free shipping. null when the store has no free-shipping discount. */
export function freeShippingGap(freeShippingFrom: number | null, merchandise: number) {
  if (freeShippingFrom == null) return null;
  return Math.max(0, Math.round((freeShippingFrom - merchandise) * 100) / 100);
}

const SYMBOLS: Record<string, string> = { ILS: "₪", USD: "$", EUR: "€" };

export function isPickupZone(zone: string) {
  return /pickup|collect|locker|איסוף|נקוד/i.test(zone);
}

export function formatMoney(amount: number, currency: string) {
  const rounded = Math.round(amount * 100) / 100;
  const text = Number.isInteger(rounded)
    ? rounded.toLocaleString("he-IL")
    : rounded.toLocaleString("he-IL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const symbol = SYMBOLS[currency];
  return symbol ? symbol + text : `${text} ${currency}`.trim();
}

export function formatShippingPrice(price: number, currency: string) {
  return price === 0 ? "משלוח חינם" : formatMoney(price, currency);
}
