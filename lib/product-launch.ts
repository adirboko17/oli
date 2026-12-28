import type { CatalogProduct } from "@/lib/catalog-model";

// Products listed here (by id) show as "coming soon" and cannot be opened or bought.
// Remove a product from this list when its launch is ready.
const upcomingProductIds = new Set<string>([
]);

export function productComingSoon(product: Pick<CatalogProduct, "id">) {
  return upcomingProductIds.has(product.id);
}
