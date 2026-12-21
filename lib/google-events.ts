export const GOOGLE_EVENTS = ["page_view", "view_item", "add_to_cart", "begin_checkout", "purchase"] as const;

export type GoogleEventName = (typeof GOOGLE_EVENTS)[number];

export type GoogleTagsConfig = {
  gtm: string | null;
  ga4: { id: string; events: GoogleEventName[] } | null;
  gads: string | null;
  code: { head: string; body: string } | null;
  currency: string;
};
