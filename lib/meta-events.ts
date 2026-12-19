export const META_EVENTS = ["PageView", "ViewContent", "AddToCart", "InitiateCheckout", "Purchase"] as const;

export type MetaEventName = (typeof META_EVENTS)[number];

export type MetaPixelConfig = {
  pixelId: string;
  events: MetaEventName[];
  currency: string;
};

export const META_EVENT_ID = /^[A-Za-z0-9_.:-]{8,100}$/;

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip")?.trim() || "";
}
