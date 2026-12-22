import type { CatalogProduct } from "@/lib/catalog-model";

// Products listed here (by id) show as "coming soon" and cannot be opened or bought.
// Remove a product from this list when its launch is ready.
const upcomingProductIds = new Set<string>([
  "678557bf-2bf7-41b2-8508-b4fbca32c59f", // Pre & shower ritual — To Go
  "bc0b33dc-16bf-4d2f-b993-482aeec7467f", // After shower ritual — To Go
  "a8365944-f795-4e5f-898b-24afebad44a5", // Spray & Away — To Go
]);

export function productComingSoon(product: Pick<CatalogProduct, "id">) {
  return upcomingProductIds.has(product.id);
}
