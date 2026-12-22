import "server-only";
import type { CatalogCollection, CatalogProduct } from "@/lib/catalog-model";
import { OLIMINI_KIT_CODE, OLIMINI_KIT_LABEL, oliminiBundleOffer } from "@/lib/olimini-kits";
import { quoteCheckout, type SettledQuote } from "@/lib/storely-shop";

type Input = Parameters<typeof quoteCheckout>[0] & {
  products: CatalogProduct[];
  collections: CatalogCollection[];
  items: { id: string; qty: number }[];
};

/**
 * The total always comes from Storely, because Storely is what charges the card.
 * A full kit in the cart is discounted by a Storely code. Storely takes one code per
 * order, so when the customer also typed one, the cheaper total wins.
 * payCode is the code that must be sent with the payment to get this same total.
 */
export async function quoteWithKit({ products, collections, items, ...input }: Input): Promise<{ quoted: SettledQuote; payCode: string }> {
  const hasKit = oliminiBundleOffer(products, collections, items).parts.some((part) => part.label === OLIMINI_KIT_LABEL);
  const [own, kit] = await Promise.all([
    quoteCheckout(input),
    hasKit ? quoteCheckout({ ...input, code: OLIMINI_KIT_CODE }) : null,
  ]);
  if (own.ok && kit?.ok && !kit.bundleBlocked && kit.discount > 0 && kit.total < own.total) {
    return { quoted: { ...kit, discountCode: OLIMINI_KIT_LABEL }, payCode: OLIMINI_KIT_CODE };
  }
  return { quoted: own, payCode: own.ok && own.bundleBlocked ? "" : input.code };
}
