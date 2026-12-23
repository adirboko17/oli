import type { CatalogCollection, CatalogProduct } from "@/lib/catalog-model";

/**
 * The full kit is sold as one Storely product: "Olimini Baby Ritual Box", which holds
 * the same four products. Its price, stock and coupons all come from Storely.
 */
export const OLIMINI_KIT_PRODUCT_ID = "e0881e88-cf85-4d91-8fb9-d21ab9ec3b38";

export type KitItemTone = "sage" | "caramel" | "honey" | "coral";

/** What is inside the kit, in the order of the baby's routine. Names, photos and prices come from the catalog. */
const OLIMINI_KIT_CONTENTS: { id: string; moment: string; text: string; tone: KitItemTone }[] = [
  {
    id: "454665e9-3a6e-44c7-9cb6-928b718094ba", // Pre & shower ritual
    moment: "לפני הרחצה ובמהלכה",
    text: "פודינג עשיר בשמנים טבעיים. מורחים ומעסים לפני הרחצה, ובשטיפה הוא נמס לקרם עדין שמנקה ומזין את העור.",
    tone: "sage",
  },
  {
    id: "e2e22be6-be0b-4747-935d-73c56af23371", // After shower ritual
    moment: "אחרי הרחצה",
    text: "קרם רך וקליל שנספג מהר. מזין ומרגיע את העור, ושומר על הלחות לאורך זמן.",
    tone: "caramel",
  },
  {
    id: "64756316-be78-425b-a792-3477aa6fae51", // Spray & Away
    moment: "בכל החתלה",
    text: "מנערים, מתיזים, ולא צריך למרוח. יוצר שכבת הגנה שמסייעת לבודד מרטיבות ולהרגיע עור אדמומי.",
    tone: "honey",
  },
  {
    id: "76a7c05c-6775-47b6-a0e3-9dd98a6798a0", // Baby Spa Ritual
    moment: "לעיסוי מפנק",
    text: "מחממים מעט שמן בכפות הידיים ומעסים בעדינות. נספג מהר בלי תחושה שומנית, ואפשר להוסיף גם למי האמבט.",
    tone: "coral",
  },
];

export function oliminiKitContents(products: CatalogProduct[]) {
  const items = OLIMINI_KIT_CONTENTS.flatMap((entry) => {
    const product = products.find((item) => item.id === entry.id);
    return product ? [{ ...entry, product }] : [];
  });
  // The "bought separately" total is only true when every product in the box is in the catalog.
  const separately = items.length === OLIMINI_KIT_CONTENTS.length
    ? moneyRound(items.reduce((sum, item) => sum + item.product.price, 0))
    : null;
  return { items, separately };
}

const subcategoryTagPrefix = "\u0001sub:";

function subcategoryNames(product: CatalogProduct) {
  return product.tags.flatMap((tag) => {
    if (!tag.startsWith(subcategoryTagPrefix)) return [];
    const name = tag.slice(subcategoryTagPrefix.length).trim();
    return name ? [name] : [];
  });
}

function isToGoName(name: string) {
  return /to\s*-?\s*go|togo/i.test(name.trim());
}

function oliminiCollection(collections: CatalogCollection[]) {
  return collections.find((collection) => /olimini/i.test(collection.title)) ?? null;
}

function orderedMembers(products: CatalogProduct[], ids: string[]) {
  const rank = new Map(ids.map((id, index) => [id, index]));
  return products
    .filter((product) => rank.has(product.id))
    .sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0));
}

function pageProducts(products: CatalogProduct[], collection: CatalogCollection | null) {
  const ids = collection?.productIds ?? [];
  const known = new Set(ids);
  const extra = products.filter((product) => {
    if (known.has(product.id)) return false;
    if (collection && product.category.trim() === collection.title.trim()) return true;
    return subcategoryNames(product).some((name) => isToGoName(name) || name.trim() === "תינוקות");
  });
  return [...orderedMembers(products, ids), ...extra];
}

export function shelfLine(products: CatalogProduct[]) {
  const pick = (pattern: RegExp) => products.find((product) => pattern.test(product.title));
  const placed = [pick(/spray/i), pick(/pre/i), pick(/after/i), pick(/baby\s*spa/i)].filter((product): product is CatalogProduct => Boolean(product));
  const used = new Set(placed.map((product) => product.id));
  return [...placed, ...products.filter((product) => !used.has(product.id))];
}

export function oliminiGroups(products: CatalogProduct[], collections: CatalogCollection[]) {
  const main: CatalogProduct[] = [];
  const toGo: CatalogProduct[] = [];
  const related: CatalogProduct[] = [];
  pageProducts(products, oliminiCollection(collections)).forEach((product) => {
    const names = subcategoryNames(product);
    if (names.some(isToGoName)) toGo.push(product);
    else if (names.some((name) => name.trim() === "תינוקות")) related.push(product);
    else main.push(product);
  });
  return { main, toGo, related };
}

export function oliminiShelfProducts(products: CatalogProduct[], collections: CatalogCollection[]) {
  return shelfLine(oliminiGroups(products, collections).main);
}

export function moneyRound(value: number) {
  return Math.round(value * 100) / 100;
}
