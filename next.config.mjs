// Old Wix addresses that are used in ads or indexed by Google, sent to their
// place on the new site. Paths in Hebrew are listed both as written and
// percent-encoded, because browsers send them encoded.
const legacy = [
  // "Oli in stores" — the Shilav ads send people here.
  ["/oli-בחנויות", "/stores"],

  // Wix shop categories and lists.
  ["/category/olimini-for-babies-מוצרים-לתינוק", "/olimini"],
  ["/category/תינוקות-olimini", "/olimini"],
  ["/category/:slug*", "/products"],
  ["/all-products", "/products"],

  // Wix product pages whose address changed (the six that kept theirs —
  // olineum, olilastic, olilax, facioli, olicalm, nippoli — need nothing).
  ["/product-page/nippoli-1", "/product-page/nippoli"],
  ["/product-page/growoli", "/product-page/f75940cb-eeaa-4ce3-a4f6-097ee08fa80b"],
  ["/product-page/my-first-time-poster", "/product-page/poster"],
  ["/product-page/olimini-pregnancy-מיני-מארז-היריון", "/product-page/olimini"],
  ["/product-page/oliveoli-סבון-גוף-ופנים-למון-גראס-ותפוז-מתוק", "/product-page/b5fa495d-7d8b-4b34-adeb-85842063d128"],
  ["/product-page/oliveoli-סבון-גוף-ופנים-שמן-זית-ולבנדר", "/product-page/4d324bad-ba94-402c-8ce8-ad664fd08804"],
  ["/product-page/olibelly-מדבקות-צילום-שבועות-ההריון", "/product-page/e4e368a2-30ec-4aea-a173-b1b731d4004b"],
  ["/product-page/מארז-שמנים-ואווירה-לבית", "/product-page/e1d029d6-71a9-4228-af5c-ab9cb34f269c"],
  ["/product-page/oliglow-סרום-לשיפור-מרקם-וגוון-העור", "/product-page/oliglow"],
  ["/product-page/olioil-שמן-אתרי-תפוז-מתוק", "/product-page/olioil--שמן-אתרי-תפוז-מתוק"],
  ["/product-page/olioil-שמן-אתרי-לבנדר", "/product-page/f90106f2-4367-4117-b860-e26fc5853799"],
  ["/product-page/אן-כמעט-אחות-גדולה", "/product-page/6bd413ea-05a6-4a43-aa7f-efb886644ba0"],
  ["/product-page/בקבוק-פרי-ללידה", "/product-page/bottle"],
  ["/product-page/copy-of-it-s-oli-for-you-gift-box", "/product-page/gift"],
  ["/product-page/best-of-oli", "/product-page/bestof"],
  ["/product-page/baby-spa-ritual-שמן-עיסוי-לתינוק", "/product-page/babyspa"],
  ["/product-page/המסע-המפלא-של-אמי-בבטן-של-אמא-סיפור-ילדים", "/product-page/646a5ccc-0202-42bd-a4e9-1e5fb7689c90"],
  ["/product-page/oli-4-pregnancy-מארז-הריון", "/product-page/oli4"],
  ["/product-page/olibox-מארז-לידה-מפנק", "/product-page/olibox"],
  ["/product-page/מבער-שמנים-מקרמיקה-בעבודת-יד", "/product-page/a1daf013-8283-4394-b0dc-c5215b5bd4d1"],

  // Ingredient (INCI) pages → the product itself.
  ["/olilastic-inci", "/product-page/olilastic"],
  ["/olineum-inci", "/product-page/olineum"],
  ["/nippoli-incl", "/product-page/nippoli"],
  ["/oliglow-incl", "/product-page/oliglow"],
  ["/inci-olilax", "/product-page/olilax"],
  ["/facioli-inci", "/product-page/facioli"],
  ["/baby-oil-inci", "/product-page/babyspa"],

  // Other Wix pages.
  ["/website-policy", "/terms"],
  ["/event-list", "/events"],
  ["/event-details/:slug*", "/events"],
  ["/oli-safecare", "/"],
  ["/about-3", "/"],
];

function withEncoded([source, destination]) {
  const encoded = encodeURI(source);
  return encoded === source ? [[source, destination]] : [[source, destination], [encoded, destination]];
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return legacy.flatMap(withEncoded).map(([source, destination]) => ({
      source,
      destination: encodeURI(destination),
      permanent: true,
    }));
  },
};

export default nextConfig;
