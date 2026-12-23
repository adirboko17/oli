import Link from "next/link";
import { productCardSub, productHref, productImage, type CatalogProduct } from "@/lib/catalog-model";
import { fmt } from "@/lib/format";
import { moneyRound, oliminiKitContents } from "@/lib/olimini-kits";
import "./OliminiKitContents.css";

type Props = {
  products: CatalogProduct[];
  kitPrice: number;
  soldOut: boolean;
  onAdd: () => void;
};

/** "What's in the box" on the olimini kit product page, directly below the product itself. */
export default function OliminiKitContents({ products, kitPrice, soldOut, onAdd }: Props) {
  const { items, separately } = oliminiKitContents(products);
  if (!items.length) return null;
  const saving = separately != null ? moneyRound(separately - kitPrice) : 0;

  return (
    <section className="okc" dir="rtl" aria-labelledby="okc-title">
      <div className="okc__inner">
        <div className="okc__head">
          <h2 id="okc-title" className="okc__title">מה מחכה בקופסה?</h2>
          <p className="okc__sub">כל שגרת הטיפוח של התינוק, מהאמבטיה ועד העיסוי. ארוז בקופסה לבנה עם נייר משי, מוכן למתנה.</p>
        </div>

        <ul className="okc__grid">
          {items.map(({ product, moment, text, tone }) => {
            const image = productImage(product);
            const ingredients = product.page.ingredients.map((item) => item.he.trim()).filter(Boolean);
            return (
              <li key={product.id} className={`okc__card okc__card--${tone}`}>
                <div className="okc__photo">
                  <span className="okc__shadow" />
                  {image ? <img src={image} alt={product.title} loading="lazy" decoding="async" /> : null}
                </div>
                <div className="okc__body">
                  <span className="okc__moment">{moment}</span>
                  <h3 className="okc__name"><bdi>{product.title}</bdi></h3>
                  <span className="okc__kind">{productCardSub(product)}</span>
                  <p className="okc__text">{text}</p>
                  {ingredients.length ? <p className="okc__ing"><b>בפנים:</b> {ingredients.join(", ")}</p> : null}
                  <div className="okc__foot">
                    <span>בנפרד {fmt(product.price)}</span>
                    <Link href={productHref(product)} aria-label={`לעמוד המוצר ${product.title}`}>לעמוד המוצר</Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="okc__total">
          <div className="okc__sum">
            {saving > 0 && separately != null ? (
              <>
                <span className="okc__save">חוסכים {fmt(saving)} במארז</span>
                <span className="okc__compare">ארבעת המוצרים בנפרד <s>{fmt(separately)}</s>, במארז {fmt(kitPrice)}</span>
              </>
            ) : <span className="okc__save">כולם יחד במארז אחד</span>}
          </div>
          <button type="button" className="okc__btn" disabled={soldOut} onClick={onAdd}>
            {soldOut ? "אזל מהמלאי" : `הוספת המארז לסל · ${fmt(kitPrice)}`}
          </button>
        </div>
      </div>
    </section>
  );
}
