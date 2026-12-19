import "server-only";

export const CHECKOUT_COOKIE = "oli_checkout";

export type PendingCheckout = {
  pregnancyWeek: number | null;
  babyBirth: string;
  heard: string;
  heardDetail: string;
  marketingConsent: boolean;
  name: string;
  email: string;
  gift: { name: string; email: string; phone: string; message: string } | null;
};

export function checkoutCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: true,
    path: "/",
    maxAge: 60 * 60 * 2,
  };
}

export function readPendingCheckout(raw: string | undefined): PendingCheckout | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<PendingCheckout>;
    const name = typeof value.name === "string" ? value.name.trim() : "";
    const email = typeof value.email === "string" ? value.email.trim() : "";
    if (!name || !email) return null;
    const gift = value.gift && typeof value.gift === "object" ? value.gift : null;
    const giftName = gift && typeof gift.name === "string" ? gift.name.trim() : "";
    const giftEmail = gift && typeof gift.email === "string" ? gift.email.trim() : "";
    return {
      pregnancyWeek: Number.isInteger(value.pregnancyWeek) ? value.pregnancyWeek as number : null,
      babyBirth: typeof value.babyBirth === "string" ? value.babyBirth : "",
      heard: typeof value.heard === "string" ? value.heard : "",
      heardDetail: typeof value.heardDetail === "string" ? value.heardDetail : "",
      marketingConsent: value.marketingConsent === true,
      name,
      email,
      gift: giftName && giftEmail
        ? {
            name: giftName,
            email: giftEmail,
            phone: gift && typeof gift.phone === "string" ? gift.phone : "",
            message: gift && typeof gift.message === "string" ? gift.message : "",
          }
        : null,
    };
  } catch {
    return null;
  }
}
