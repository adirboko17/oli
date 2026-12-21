"use client";

import Link from "next/link";
import "./account-entry.css";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { isArticleSection } from "@/lib/article-paths";
import { findUser, formatPhone, saveUser, useAccountGreeting, useOliUser } from "@/lib/account-session";
import { catalogMenu, menuHref } from "@/lib/catalog-menu";
import { productComingSoon } from "@/lib/product-launch";
import { catalogLineSale, customerTags, giftPriceLabel, openGiftMax, productBlurb, productCardSub, productHref, productImage, productSoldOut, type CatalogProduct } from "@/lib/catalog-model";
import { FF, fmt } from "@/lib/format";
import { oliminiBundleOffer } from "@/lib/olimini-kits";
import { freeShippingGap, isGiftLineId } from "@/lib/shipping";
import { Hx } from "@/components/hx";
import {
  IconBag, IconSearch, IconUser,
} from "@/components/icons";
import { useSite } from "@/components/site";
import { A11yWidget } from "@/components/widgets";
import MobileMenu from "@/components/MobileMenu";
import { ArticlesEventsNav } from "@/components/articles/ContentMenu";
import { PodcastNavDropdown } from "@/components/podcasts/PodcastMenu";
import PromoFivePercent from "@/components/PromoFivePercent";
import type { QuizFlow } from "@/lib/shop-quiz";
import { PromoGate } from "@/components/promo/promo-gate";
import { SiteFooter } from "@/components/final/FooterAndPromo";
import { HeaderContactLink } from "@/components/contact/ContactPage";

function promoMessages(freeShippingFrom: number | null) {
  return [freeShippingFrom ? `משלוח חינם בהזמנה מעל ${freeShippingFrom} ש״ח` : "", "5% הנחה בהזמנה הראשונה לנרשמות", "בטוח לשימוש בהריון ולאחר לידה"].filter(Boolean);
}
const POPULAR = ["סימני מתיחה", "שמן עיסוי", "הנקה", "מארזי מתנה", "ספרים"];

const social = {
  width: 42, height: 42, borderRadius: "50%", border: "1px solid #5A4340",
  display: "flex", alignItems: "center", justifyContent: "center", color: "#E6D2C6",
} as const;

function Promo() {
  const { freeShippingFrom } = useSite();
  const messages = promoMessages(freeShippingFrom);
  const row = (key: string) => (
    <div key={key} style={{ display: "flex", alignItems: "center", gap: 24, paddingRight: 24 }}>
      {[0, 1].map((copy) =>
        messages.map((m, i) => (
          <span key={copy + "-" + i} style={{ display: "contents" }}>
            <span dir="rtl" style={{ whiteSpace: "nowrap" }}>{m}</span>
            <span style={{ color: "#C9A08A", fontSize: 10 }}>✦</span>
          </span>
        )),
      )}
    </div>
  );
  return (
    <>
      <div className="promo-desk" style={{ background: "#F3D9C6", color: "#3A2826", fontSize: 13, letterSpacing: ".04em", display: "flex", justifyContent: "center", gap: 28, padding: "9px 16px", flexWrap: "wrap" }}>
        {freeShippingFrom ? (
          <>
            <span>משלוח חינם בהזמנה מעל {freeShippingFrom} ש״ח</span>
            <span style={{ opacity: 0.5 }}>·</span>
          </>
        ) : null}
        <span>5% הנחה בהזמנה הראשונה לנרשמות</span>
      </div>
      <div className="promo-mob" style={{ background: "#F3D9C6", color: "#3A2826", fontSize: 13, letterSpacing: ".04em", overflow: "hidden", height: 36, alignItems: "center", direction: "ltr", WebkitMaskImage: "linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)", maskImage: "linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)" }}>
        <div style={{ display: "flex", width: "max-content", animation: "oliMarquee 22s linear infinite" }}>
          {row("a")}
          {row("b")}
        </div>
      </div>
      <style>{`
        .promo-mob { display: none; }
        @media (max-width: 767px) {
          .promo-desk { display: none !important; }
          .promo-mob {
            display: flex !important;
            height: auto !important;
            box-sizing: border-box;
            min-height: calc(36px + env(safe-area-inset-top));
            padding-top: env(safe-area-inset-top);
          }
        }
      `}</style>
    </>
  );
}

function Header({ hello }: { hello: string }) {
  const site = useSite();
  const path = usePathname();
  const home = path === "/";
  const prod = path.startsWith("/products") || path.startsWith("/product") || path.startsWith("/olimini");
  const stores = path.startsWith("/stores");
  const articlesOn = isArticleSection(path) || path.startsWith("/events");
  const pod = path.startsWith("/podcast");
  const nav = (on: boolean) => ({ fontWeight: on ? 600 : 400, fontSize: 15, whiteSpace: "nowrap" as const, color: "#3A2826" });
  const [menuTop, setMenuTop] = useState(108);
  const [prodOpen, setProdOpen] = useState(false);
  const hideProd = useRef<number | undefined>(undefined);
  const router = useRouter();
  const { user, label: accountLabel } = useAccountGreeting(hello);
  const groups = catalogMenu(site.products, site.collections);
  const openMine = () => { if (user) router.push("/account"); else site.openAccount(); };

  useEffect(() => {
    const el = site.headerRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const hh = Math.round(rect.height) - 1;
      if (hh > 20) site.setHeaderH(hh);
      const bottom = Math.max(0, Math.round(rect.bottom));
      setMenuTop((prev) => (prev === bottom ? prev : bottom));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    const t1 = setTimeout(measure, 300);
    const t2 = setTimeout(measure, 1200);
    return () => {
      ro.disconnect();
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [site]);

  const categories = [
    { label: "כל המוצרים", href: "/products", count: site.products.length, cms: "nav" as const, cmsId: "all-products" },
    ...groups.map((group) => ({ label: group.label, href: menuHref(group.id), count: group.count, cms: "category" as const, cmsId: group.id })),
  ];

  return (
    <header ref={site.headerRef} style={{ position: "sticky", top: 0, zIndex: 20, background: "transparent", ["--oli-header-h" as string]: `${menuTop}px` }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none", background: "rgba(255,255,255,.94)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", borderBottom: "1px solid #EFE4DC" }} />
      <div className="desk-nav" style={{ position: "relative", zIndex: 1, maxWidth: 1320, margin: "0 auto", padding: "12px clamp(16px,4.5vw,32px)", display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 24 }}>
        <nav style={{ display: "flex", gap: "clamp(10px,1.35vw,22px)", fontSize: 15, whiteSpace: "nowrap", alignItems: "center", minWidth: 0 }}>
          <Link href="/" data-cms="nav" data-cms-id="home" style={nav(home)}>דף הבית</Link>
          <div onMouseEnter={() => { window.clearTimeout(hideProd.current); setProdOpen(true); }} onMouseLeave={() => { hideProd.current = window.setTimeout(() => setProdOpen(false), 120); }} style={{ position: "relative", display: "flex", alignItems: "center", gap: 4, padding: "12px 0", margin: "-12px 0" }}>
            <Link href="/products" data-cms="nav" data-cms-id="products" style={nav(prod)}>המוצרים של Oli</Link>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ transition: "transform .3s", transform: prodOpen ? "rotate(180deg)" : "none", opacity: 0.7 }}><path d="M6 9l6 6 6-6" /></svg>
            <div style={{ position: "absolute", top: "100%", right: -14, minWidth: 260, background: "#FFFFFF", borderRadius: 16, boxShadow: "0 18px 50px rgba(42,28,26,.14)", border: "1px solid #EFE4DC", padding: 8, display: "flex", flexDirection: "column", zIndex: 30, opacity: prodOpen ? 1 : 0, transform: prodOpen ? "translateY(0)" : "translateY(-6px)", pointerEvents: prodOpen ? "auto" : "none", transition: "opacity .25s ease, transform .3s cubic-bezier(.2,.8,.2,1)" }}>
              <Hx as={Link} href="/products" data-cms="nav" data-cms-id="all-products" style={dropLink} hover={{ background: "#F8EFE9" }}>כל המוצרים<span style={{ fontSize: 12, color: "#8A6C64" }}>{site.products.length}</span></Hx>
              {groups.map((group) => (
                <Hx key={group.id} as={Link} href={menuHref(group.id)} data-cms="category" data-cms-id={group.id} style={dropLink} hover={{ background: "#F8EFE9" }}>
                  {group.label}<span style={{ fontSize: 12, color: "#8A6C64" }}>{group.count}</span>
                </Hx>
              ))}
            </div>
          </div>
          <Link href="/stores" data-cms="nav" data-cms-id="stores" style={nav(stores)}>Oli בחנויות</Link>
          <ArticlesEventsNav active={articlesOn} />
          <PodcastNavDropdown active={pod} />
        </nav>
        <Link href="/" style={{ display: "flex", alignItems: "center" }}>
          <img src="/assets/logo-brown.png" alt={site.storeName} style={{ height: 46, display: "block" }} />
        </Link>
        <div style={{ display: "flex", gap: "clamp(10px,1.4vw,18px)", justifyContent: "flex-end", alignItems: "center", fontSize: 14, whiteSpace: "nowrap" }}>
          <HeaderContactLink showLabel={site.wide} />
          <Hx as="button" onClick={site.openSearch} style={iconLink} hover={{ background: "#F8EFE9" }}>
            <IconSearch /><span>חיפוש</span>
          </Hx>
          <Hx as="button" onClick={openMine} style={iconLink} hover={{ background: "#F8EFE9" }}>
            <IconUser /><span>{accountLabel}</span>
          </Hx>
          <Hx as="button" onClick={site.openCart} aria-label="סל קניות" style={cartBtn} hover={{ background: "#A85A3A" }}>
            <IconBag /><span>סל</span>
            <span style={{ background: "#F3D9C6", color: "#3A2826", borderRadius: 999, minWidth: 22, height: 22, padding: "0 6px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}>{site.cartCount}</span>
          </Hx>
        </div>
      </div>

      <div className="mob-nav" style={{ position: "relative", zIndex: 1, padding: "12px 16px", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 12 }}>
        <div style={{ justifySelf: "start" }}>
          <MobileMenu categories={categories} onAccount={openMine} accountLabel={accountLabel} />
        </div>
        <Link href="/" style={{ display: "flex", alignItems: "center" }}>
          <img src="/assets/logo-brown.png" alt={site.storeName} style={{ height: 46, display: "block" }} />
        </Link>
        <div style={{ justifySelf: "end", display: "flex", gap: 6, alignItems: "center" }}>
          <button type="button" onClick={site.openSearch} aria-label="חיפוש" style={{ width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", color: "#3A2826", background: "transparent", border: 0 }}>
            <IconSearch />
          </button>
          <button type="button" onClick={site.openCart} aria-label="סל קניות" style={{ position: "relative", width: 44, height: 44, border: 0, borderRadius: 999, background: "#3A2826", color: "#FBF5EF", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <IconBag />
            <span style={{ position: "absolute", top: -4, left: -4, background: "#A85A3A", color: "#FBF5EF", borderRadius: 999, minWidth: 19, height: 19, padding: "0 5px", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, border: "2px solid #FBF5EF" }}>{site.cartCount}</span>
          </button>
        </div>
      </div>
      <style>{`
        .mob-nav { display: none; }
        @media (max-width: 1199px) {
          .desk-nav { display: none !important; }
          .mob-nav { display: grid !important; }
        }
      `}</style>
    </header>
  );
}

const dropLink: CSSProperties = { display: "flex", justifyContent: "space-between", gap: 24, padding: "11px 14px", borderRadius: 10, fontSize: 15, color: "#3A2826" };

const iconLink = {
  display: "flex", alignItems: "center", gap: 7, height: 40, padding: "0 10px",
  borderRadius: 999, color: "#3A2826", background: "transparent", border: 0, fontSize: 14,
} as const;

const cartBtn = {
  position: "relative" as const, display: "flex", alignItems: "center", gap: 8, height: 42,
  padding: "0 18px 0 16px", border: 0, borderRadius: 999, background: "#3A2826", color: "#FFFFFF", fontSize: 14, fontWeight: 600,
};

function useShown(open: boolean, duration = 650) {
  const [present, setPresent] = useState(open);
  const [visible, setVisible] = useState(open);
  useEffect(() => {
    if (open) {
      setPresent(true);
      const first = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
      return () => cancelAnimationFrame(first);
    }
    setVisible(false);
    const t = window.setTimeout(() => setPresent(false), duration);
    return () => window.clearTimeout(t);
  }, [open, duration]);
  return { present, visible };
}

function SearchOverlay() {
  const site = useSite();
  const ref = useRef<HTMLInputElement>(null);
  const { present, visible } = useShown(site.search, 560);
  useEffect(() => {
    if (!site.search) return;
    const t = setTimeout(() => ref.current?.focus(), 350);
    return () => clearTimeout(t);
  }, [site.search]);

  const t = site.q.trim().toLowerCase();
  const res = t
    ? site.products.filter((product) => !productComingSoon(product) && `${product.title} ${productBlurb(product)} ${customerTags(product.tags).join(" ")}`.toLowerCase().includes(t))
    : [];

  if (!present) return null;

  return (
    <>
      <div onClick={site.closeAll} style={{ position: "fixed", inset: 0, zIndex: 72, background: "rgba(42,28,26,.42)", backdropFilter: visible ? "blur(3px)" : "none", opacity: visible ? 1 : 0, pointerEvents: visible ? "auto" : "none", transition: "opacity .4s ease" }} />
      <div data-scroll-lock-allow style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 73, background: "#FFFFFF", color: "#3A2826", padding: site.mobile ? "calc(14px + env(safe-area-inset-top)) 16px 22px" : "36px 32px 40px", height: "auto", maxHeight: site.mobile ? "82dvh" : "100dvh", overflowY: "auto", borderRadius: site.mobile ? "0 0 24px 24px" : "0 0 28px 28px", boxShadow: "0 20px 60px rgba(42,28,26,.2)", transform: visible ? "translateY(0)" : "translateY(-104%)", transition: "transform .55s cubic-bezier(.7,0,.2,1)" }} aria-label="חיפוש">
        <div style={{ maxWidth: 880, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 12, borderBottom: "2px solid #3A2826", padding: "6px 0" }}>
              <IconSearch size={26} />
              <input ref={ref} value={site.q} onChange={(e) => site.setQ(e.target.value)} placeholder="מה את מחפשת?" style={{ flex: 1, minWidth: 0, border: 0, background: "transparent", fontFamily: FF, fontSize: "clamp(22px,4vw,32px)", fontWeight: 500, color: "#3A2826", outline: "none", padding: "4px 0" }} />
            </div>
            <Hx as="button" onClick={site.closeAll} aria-label="סגירה" style={closeBtn} hover={{ background: "#3A2826", color: "#FBF5EF", borderColor: "#3A2826" }}>✕</Hx>
          </div>
          {!t && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <span style={{ fontSize: 13, color: "#8A6C64", fontWeight: 600 }}>חיפושים פופולריים</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {POPULAR.map((label) => (
                  <Hx key={label} as="button" onClick={() => site.setQ(label.split(" ")[0])} style={pillBtn} hover={{ background: "#3A2826", color: "#FBF5EF", borderColor: "#3A2826" }}>{label}</Hx>
                ))}
              </div>
            </div>
          )}
          {!!t && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13, color: "#8A6C64", fontWeight: 600 }}>{res.length ? res.length + " תוצאות" : ""}</span>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,260px),1fr))", gap: "4px 20px", maxHeight: "52vh", overflowY: "auto" }}>
                {res.slice(0, 12).map((p) => (
                  <Hx key={p.id} as={Link} href={productHref(p)} style={{ display: "flex", alignItems: "center", gap: 14, padding: 10, borderRadius: 14, color: "#3A2826" }} hover={{ background: "#F8EFE9" }}>
                    <div style={thumbStyle(productImage(p))} />
                    <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, flex: 1 }}>
                      <span style={{ fontFamily: FF, fontWeight: 500, fontSize: 17 }}>{p.title}</span>
                      <span style={{ fontSize: 13, color: "#6E5650", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{productCardSub(p)}</span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 14 }}>{giftPriceLabel(p) ?? fmt(p.price)}</span>
                  </Hx>
                ))}
              </div>
              {!res.length && <span style={{ fontSize: 16, color: "#5E4844", padding: "12px 0" }}>לא מצאנו תוצאות. נסי מילה אחרת, למשל &quot;שמן&quot; או &quot;מארז&quot;.</span>}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function thumbStyle(src: string | null) {
  return {
    width: 52,
    height: 64,
    borderRadius: 10,
    flexShrink: 0,
    backgroundColor: "#F6EEE8",
    backgroundImage: src ? `url("${src}")` : undefined,
    backgroundSize: "contain" as const,
    backgroundRepeat: "no-repeat" as const,
    backgroundPosition: "center" as const,
    backgroundBlendMode: "darken" as const,
  };
}

const closeBtn = {
  width: 40, height: 40, flexShrink: 0, borderRadius: 999, border: "1px solid #CDB5A8",
  background: "transparent", color: "#3A2826", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center",
} as const;

const pillBtn = {
  padding: "10px 16px", borderRadius: 999, border: "1px solid #CDB5A8", background: "transparent", color: "#3A2826", fontSize: 14,
} as const;

function AccountDrawer() {
  const site = useSite();
  const router = useRouter();
  const { present, visible } = useShown(site.account, 450);
  const [step, setStep] = useState<"phone" | "code" | "name" | "done">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [bad, setBad] = useState(false);
  const [left, setLeft] = useState(30);
  const [form, setForm] = useState({ name: "", age: "", email: "", city: "", addr: "", due: "" });
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [demoCode, setDemoCode] = useState(true);
  const verifying = useRef(false);

  useEffect(() => {
    if (!site.account) return;
    setStep("phone");
    setCode("");
    setBad(false);
  }, [site.account]);

  useEffect(() => {
    if (step !== "code" || left <= 0) return;
    const t = window.setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [step, left]);

  if (!present) return null;
  const open = visible;
  const phoneOk = /^05\d{8}$/.test(phone);
  const nameOk = form.name.trim().length > 1 && Number(form.age) >= 16 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) && form.city.trim() && form.addr.trim();

  async function send() {
    if (!phoneOk || sending) return;
    setSending(true);
    setSendError("");
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = (await res.json().catch(() => ({}))) as { demo?: boolean; message?: string };
      if (!res.ok) {
        setSendError(data.message || "לא הצלחנו לשלוח קוד");
        return;
      }
      setDemoCode(data.demo !== false);
      setStep("code");
      setCode("");
      setBad(false);
      setLeft(30);
    } catch {
      setSendError("לא הצלחנו לשלוח קוד");
    } finally {
      setSending(false);
    }
  }

  async function onCode(value: string) {
    const next = value.replace(/\D/g, "").slice(0, 6);
    setCode(next);
    setBad(false);
    if (next.length < 6 || verifying.current) return;
    verifying.current = true;
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, code: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { user?: { name: string; phone: string; email: string; age: string; city: string; addr: string; due: string; isNew: boolean } | null };
      if (!res.ok) {
        setBad(true);
        setCode("");
        return;
      }
      const local = findUser(phone);
      const remembered = data.user?.name ? data.user : local?.name ? { ...local, isNew: false as const } : null;
      if (remembered) finish(remembered);
      else setStep("name");
    } catch {
      setBad(true);
      setCode("");
    } finally {
      verifying.current = false;
    }
  }

  async function finish(user: { name: string; phone: string; email: string; age: string; city: string; addr: string; due: string; isNew: boolean }) {
    const saved = { ...user, phone, isNew: user.isNew };
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(saved),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as { user?: typeof saved };
        saveUser({ ...(data.user ?? saved), isNew: user.isNew });
      } else {
        saveUser(saved);
      }
    } catch {
      saveUser(saved);
    }
    setForm({ name: saved.name, age: saved.age, email: saved.email, city: saved.city, addr: saved.addr, due: saved.due });
    setStep("done");
    window.setTimeout(() => {
      site.closeAll();
      router.push("/account");
    }, 700);
  }

  const box = site.mobile
    ? { position: "fixed" as const, left: 0, right: 0, bottom: 0, maxHeight: "92dvh", zIndex: 73, background: "#FFFFFF", color: "#3A2826", borderRadius: "26px 26px 0 0", display: "flex", flexDirection: "column" as const, boxShadow: "0 -20px 60px rgba(42,28,26,.25)", transform: open ? "translateY(0)" : "translateY(104%)", transition: "transform .6s cubic-bezier(.32,1.2,.4,1)" }
    : { position: "fixed" as const, top: "50%", left: "50%", width: "min(440px,92vw)", maxHeight: "90vh", zIndex: 73, background: "#FFFFFF", color: "#3A2826", display: "flex", flexDirection: "column" as const, borderRadius: 28, boxShadow: "0 30px 80px rgba(42,28,26,.28)", opacity: open ? 1 : 0, transform: open ? "translate(-50%,-50%) scale(1)" : "translate(-50%,-46%) scale(.96)", transition: "opacity .3s ease, transform .45s cubic-bezier(.32,1.2,.4,1)" };

  return (
    <>
      <div onClick={site.closeAll} style={backdrop(72, open)} />
      <aside data-scroll-lock-allow style={box} className="account-entry" role="dialog" aria-modal="true" aria-label="כניסה לחשבון">
        {site.mobile && <div style={{ display: "flex", justifyContent: "center", paddingTop: 10 }}><span style={{ width: 44, height: 4, borderRadius: 2, background: "#D8C3B6" }} /></div>}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 20px 0" }}>
          {step === "code" || step === "name" ? <button type="button" onClick={() => setStep(step === "name" ? "code" : "phone")} style={{ height: 40, padding: "0 14px", borderRadius: 999, border: 0, background: "#F8EFE9", color: "#3A2826", fontSize: 14 }}>→ חזרה</button> : <span />}
          <button className="account-entry__close" type="button" onClick={site.closeAll} aria-label="סגירה"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 12" /></svg></button>
        </div>
        <div style={{ padding: "8px clamp(24px,6vw,40px) calc(36px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: 22, overflowY: "auto" }}>
          {step === "phone" && (
            <div className="account-entry__welcome">
              <div className="account-entry__brand"><img src="/assets/logo-brown.png" alt="Oli safe care" /></div>
              <div className="account-entry__intro">
                <span className="account-entry__eyebrow">המקום שלך ב־Oli</span>
                <h2>ברוכה הבאה</h2>
                <p>כל מה ששלך, במקום אחד.<br />נשלח לך קוד לנייד לכניסה או להרשמה.</p>
              </div>
              <form className="account-entry__form" onSubmit={(event) => { event.preventDefault(); void send(); }}>
                <label className="account-entry__label" htmlFor="account-phone">מספר הנייד שלך</label>
                <div className="account-entry__phone">
                  <span className="account-entry__prefix" aria-hidden="true">+972</span>
                  <input id="account-phone" name="phone" autoComplete="tel-national" value={phone} onChange={(e) => { setPhone(e.target.value.replace(/\D/g, "").slice(0, 10)); setSendError(""); }} type="tel" inputMode="numeric" placeholder="050-000-0000" aria-describedby={sendError ? "account-phone-error" : "account-phone-note"} aria-invalid={sendError ? true : undefined} />
                  <svg className="account-entry__phone-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10 5h4M11 18.5h2" /></svg>
                </div>
                {sendError && <span id="account-phone-error" role="alert" className="account-entry__error">{sendError}</span>}
                <button className="account-entry__submit" type="submit" disabled={!phoneOk || sending} aria-busy={sending}>
                  <span>{sending ? "שולחים קוד..." : "שלחו לי קוד כניסה"}</span>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
                </button>
                <span id="account-phone-note" className="account-entry__note"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>קוד חד־פעמי, בלי לזכור סיסמה</span>
              </form>
              <div className="account-entry__gift">
                <span className="account-entry__gift-value"><b>5<span>%</span></b><span>מתנת הצטרפות</span></span>
                <div><strong>נפגשות כאן לראשונה?</strong><p>ניצור לך חשבון ונעניק לך<br />5% הנחה על ההזמנה הראשונה.</p></div>
              </div>
            </div>
          )}
          {step === "code" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 30, lineHeight: 1.15 }}>הקוד בדרך אלייך</span>
                <span style={{ fontSize: 16, lineHeight: 1.55, color: "#5E4844" }}>שלחנו קוד בן 6 ספרות למספר <span style={{ direction: "ltr", display: "inline-block", fontWeight: 600, color: "#3A2826" }}>{formatPhone(phone)}</span></span>
              </div>
              <div style={{ position: "relative", direction: "ltr" }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(6,1fr)", gap: 8 }}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <span key={i} style={{ height: 56, borderRadius: 14, border: "1.5px solid " + (code[i] ? "#3A2826" : "#E6D2C6"), display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, fontWeight: 600 }}>{code[i] || ""}</span>
                  ))}
                </div>
                <input value={code} onChange={(e) => onCode(e.target.value)} type="tel" inputMode="numeric" autoComplete="one-time-code" maxLength={6} aria-label="קוד אימות" autoFocus style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%" }} />
              </div>
              {bad && <span style={{ fontSize: 14, color: "#A33A2A" }}>הקוד לא תואם. נסי שוב.</span>}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 14, color: "#6E5650" }}>
                {left <= 0 ? <button type="button" onClick={send} style={textBtn}>שליחת קוד חדש</button> : <span>קוד חדש בעוד 0:{String(left).padStart(2, "0")}</span>}
                <button type="button" onClick={() => setStep("phone")} style={{ ...textBtn, color: "#3A2826" }}>שינוי מספר</button>
              </div>
              {demoCode && <span style={{ fontSize: 13, color: "#8A6C64" }}>לצורך ההדגמה, כל קוד בן 6 ספרות יעבוד עד שחיבור פולסים יופעל.</span>}
            </div>
          )}
          {step === "name" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 32, lineHeight: 1.1 }}>נעים להכיר</span>
                <span style={{ fontSize: 15, lineHeight: 1.55, color: "#6E5650" }}>שלב אחרון. כמה פרטים כדי שנוכל להתאים לך מוצרים ולשלוח אלייך הזמנות.</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) 88px", gap: 10 }}>
                <Soft label="שם מלא" value={form.name} onChange={(name) => setForm({ ...form, name })} placeholder="השם שלך" />
                <Soft label="גיל" value={form.age} onChange={(age) => setForm({ ...form, age })} placeholder="—" type="number" center />
              </div>
              <Soft label="אימייל" value={form.email} onChange={(email) => setForm({ ...form, email })} placeholder="name@email.com" type="email" ltr />
              <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.5fr)", gap: 10 }}>
                <Soft label="עיר" value={form.city} onChange={(city) => setForm({ ...form, city })} placeholder="עיר" />
                <Soft label="רחוב ומספר" value={form.addr} onChange={(addr) => setForm({ ...form, addr })} placeholder="רחוב ומספר" />
              </div>
              <Soft label="תאריך לידה משוער" value={form.due} onChange={(due) => setForm({ ...form, due })} type="date" />
              <button type="button" disabled={!nameOk} onClick={() => finish({ ...form, phone, isNew: true })} style={{ height: 54, border: 0, borderRadius: 999, background: nameOk ? "#3A2826" : "#E6D2C6", color: "#FFFFFF", fontSize: 16, fontWeight: 600 }}>יצירת החשבון</button>
            </div>
          )}
          {step === "done" && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "28px 0 12px", textAlign: "center" }}>
              <span style={{ width: 64, height: 64, borderRadius: "50%", background: "#F3D9C6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28 }}>✓</span>
              <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 30 }}>היי {form.name || findUser(phone)?.name}</span>
              <span style={{ fontSize: 16, color: "#5E4844" }}>מעבירים אותך לאזור האישי</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

function Soft({ label, value, onChange, placeholder, type, ltr, center }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; ltr?: boolean; center?: boolean }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12, fontWeight: 500, color: "#8A6C64" }}>{label}
      <input value={value} type={type || "text"} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ height: 50, border: "1.5px solid transparent", borderRadius: 14, padding: "0 16px", fontSize: 16, fontFamily: "inherit", color: "#3A2826", outline: "none", width: "100%", background: "#FBF5F1", ...(ltr ? { direction: "ltr" as const, textAlign: "right" as const } : null), ...(center ? { textAlign: "center" as const } : null) }} />
    </label>
  );
}

const textBtn: CSSProperties = { background: "transparent", border: 0, padding: 0, fontSize: 14, color: "#A85A3A", textDecoration: "underline" };
function shippingCompanions(products: CatalogProduct[], items: { id: string }[], gap: number | null) {
  if (gap == null || gap <= 0) return [];
  const inCart = new Set(items.map((item) => item.id));
  const categories = new Set(products.flatMap((product) => inCart.has(product.id) && product.category.trim() ? [product.category.trim()] : []));
  const pool = products.filter((product) => !productComingSoon(product) && !inCart.has(product.id) && product.price > 0 && !giftPriceLabel(product) && openGiftMax(product.tags) == null && !productSoldOut(product));
  const ranked = pool.map((product) => ({
    product,
    closes: product.price >= gap && product.price <= Math.max(gap * 1.8, gap + 90),
    same: categories.has(product.category.trim()),
    distance: Math.abs(product.price - gap),
  })).sort((a, b) => Number(b.closes) - Number(a.closes) || Number(b.same) - Number(a.same) || a.distance - b.distance);
  const picked: CatalogProduct[] = [];
  for (const item of ranked) {
    if (picked.length === 3) break;
    picked.push(item.product);
  }
  return picked;
}

function CartDrawer() {
  const site = useSite();
  const listTotal = site.items.reduce((a, x) => a + x.price * x.qty, 0);
  const bundle = oliminiBundleOffer(site.products, site.collections, site.items);
  const total = Math.max(0, Math.round((listTotal - bundle.amount) * 100) / 100);
  const digitalCart = site.items.length > 0 && site.items.every((item) => isGiftLineId(item.id));
  const physicalTotal = Math.max(0, Math.round((site.items.reduce((sum, item) => isGiftLineId(item.id) ? sum : sum + item.price * item.qty, 0) - bundle.amount) * 100) / 100);
  const gap = digitalCart ? 0 : freeShippingGap(site.freeShippingFrom, physicalTotal);
  const companions = digitalCart ? [] : shippingCompanions(site.products, site.items, gap);
  const sales = new Map(site.items.map((item) => [item.id, catalogLineSale(site.products, item.id)]));
  const saleSavings = Math.round(site.items.reduce((sum, item) => {
    const sale = sales.get(item.id);
    return sale ? sum + (sale.was - item.price) * item.qty : sum;
  }, 0) * 100) / 100;
  const saleBadge = [...sales.values()].find((sale) => sale)?.badge ?? "";
  const { present, visible } = useShown(site.cartOpen);
  if (!present) return null;
  const open = visible;
  const ship = digitalCart ? "משלוח דיגיטלי · חינם" : gap == null ? "" : gap === 0 ? "✓ מגיע לך משלוח חינם" : "עוד " + fmt(gap) + " ומקבלים משלוח חינם";
  const shipProgress = digitalCart || gap === 0 ? 100 : gap == null || !site.freeShippingFrom ? 0 : Math.min(100, (physicalTotal / site.freeShippingFrom) * 100);
  return (
    <>
      <div onClick={site.closeCart} style={backdrop(70, open)} />
      <aside data-scroll-lock-allow style={panel(open, site.mobile, true)} aria-label="סל קניות">
        {site.mobile && <div style={{ display: "flex", justifyContent: "center", paddingTop: 10 }}><span style={{ width: 44, height: 4, borderRadius: 2, background: "#D8C3B6" }} /></div>}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "20px 24px 18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 28, letterSpacing: "-.01em" }}>הסל שלך</span>
            <span style={{ fontSize: 13, fontWeight: 500, color: "#A85A3A", background: "#F8EFE9", padding: "4px 10px", borderRadius: 999 }}>{site.cartCount === 1 ? "פריט אחד" : site.cartCount + " פריטים"}</span>
          </div>
          <Hx as="button" onClick={site.closeCart} aria-label="סגירה" style={{ ...closeBtn, borderColor: "#E6D2C6" }} hover={{ background: "#3A2826", color: "#FFFFFF", borderColor: "#3A2826" }}>✕</Hx>
        </div>
        {ship ? (
          <div style={{ margin: "0 24px", padding: "14px 16px", borderRadius: 16, background: "#FBF5F1", display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, color: "#3A2826" }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#A85A3A" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7h11v9H3z" /><path d="M14 10h4l3 3v3h-7" /><circle cx="7" cy="17.5" r="1.6" /><circle cx="17" cy="17.5" r="1.6" /></svg>
              <span>{ship}</span>
            </div>
            <div style={{ height: 4, borderRadius: 2, background: "#EBDAD0", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 3, background: "#A85A3A", width: shipProgress + "%", transition: "width .6s cubic-bezier(.2,.8,.2,1)" }} />
            </div>
          </div>
        ) : null}
        {!site.items.length ? (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: "40px 24px", textAlign: "center" }}>
            <span style={{ width: 76, height: 76, borderRadius: "50%", background: "#F8EFE9", display: "flex", alignItems: "center", justifyContent: "center", color: "#A85A3A" }}><IconBag size={30} /></span>
            <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 24 }}>הסל עדיין ריק</span>
            <span style={{ fontSize: 15, color: "#6E5650", maxWidth: 260, lineHeight: 1.5 }}>מוצרים בטוחים להריון ולאחר לידה מחכים לך באתר</span>
            <Link href="/products" onClick={site.closeCart} style={{ marginTop: 6, background: "#3A2826", color: "#FFFFFF", height: 50, padding: "0 28px", borderRadius: 999, fontSize: 15, fontWeight: 600, display: "inline-flex", alignItems: "center" }}>למוצרים של Oli</Link>
          </div>
        ) : (
          <>
            <div style={{ flex: 1, overflowY: "auto", padding: "12px 24px", display: "flex", flexDirection: "column" }}>
              {site.items.map((x, i) => (
                <div key={x.id} style={{ display: "flex", gap: 16, padding: "16px 0", borderBottom: "1px solid #F1E5DD", opacity: open ? 1 : 0, transform: open ? "none" : "translateY(14px)", transition: `opacity .45s ease ${open ? 0.2 + i * 0.06 : 0}s, transform .5s cubic-bezier(.2,.8,.2,1) ${open ? 0.2 + i * 0.06 : 0}s` }}>
                  <div style={{ ...thumbStyle(x.image), width: 88, height: 110, borderRadius: 14 }} />
                  <div style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0, flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                      <span style={{ fontFamily: FF, fontWeight: 500, fontSize: 18, lineHeight: 1.2 }}>{x.name}</span>
                      <button type="button" onClick={() => site.setQty(x.id, -x.qty)} aria-label="הסרה" style={{ flexShrink: 0, width: 28, height: 28, borderRadius: "50%", border: 0, background: "transparent", color: "#8A6C64", fontSize: 12 }}>✕</button>
                    </div>
                    <span style={{ fontSize: 13, color: "#6E5650", lineHeight: 1.45 }}>{x.sub}</span>
                    {sales.get(x.id) ? <span style={saleChip}>{sales.get(x.id)?.badge}</span> : null}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto", paddingTop: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", background: "#F8EFE9", borderRadius: 999, height: 34, padding: "0 2px" }}>
                        <button type="button" onClick={() => site.setQty(x.id, 1)} aria-label="הוספה" style={qtyBtn}>+</button>
                        <span style={{ minWidth: 22, textAlign: "center", fontSize: 14, fontWeight: 600 }}>{x.qty}</span>
                        <button type="button" onClick={() => site.setQty(x.id, -1)} aria-label="הפחתה" style={qtyBtn}>−</button>
                      </div>
                      <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 1.2 }}>
                        {sales.get(x.id) ? <span style={{ fontSize: 13, color: "#9C847C", textDecoration: "line-through", whiteSpace: "nowrap" }}>{fmt((sales.get(x.id)?.was ?? 0) * x.qty)}</span> : null}
                        <span style={{ fontWeight: 600, fontSize: 16, whiteSpace: "nowrap", color: sales.get(x.id) ? "#A85A3A" : undefined }}>{fmt(x.price * x.qty)}</span>
                      </span>
                    </div>
                  </div>
                </div>
              ))}
              {companions.length > 0 && (
                <div style={{ margin: "18px 0 8px", padding: "16px 14px 14px", borderRadius: 20, background: "#FBF5F1" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 12 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      <span style={{ fontSize: 12, fontWeight: 600, letterSpacing: ".04em", color: "#A85A3A" }}>משלימים לסל</span>
                      <span style={{ fontFamily: FF, fontWeight: 400, fontSize: 20, letterSpacing: "-.02em", lineHeight: 1.2 }}>עוד {fmt(gap ?? 0)} למשלוח חינם</span>
                    </div>
                  </div>
                  <div className="oli-ship-row">
                    {companions.map((product) => {
                      const image = productImage(product);
                      const closes = product.price >= (gap ?? 0);
                      return (
                        <div key={product.id} style={{ flex: "0 0 148px", scrollSnapAlign: "start", display: "flex", flexDirection: "column", gap: 8, padding: 8, borderRadius: 16, background: "#FFFFFF", border: "1px solid #F1E5DD" }}>
                          <div style={{ position: "relative" }}>
                            <div style={{ ...thumbStyle(image), width: "100%", height: 96, borderRadius: 12, backgroundColor: "#F8EFE9" }} />
                            {closes && <span style={{ position: "absolute", top: 6, right: 6, background: "#F3D9C6", color: "#3A2826", borderRadius: 999, padding: "3px 7px", fontSize: 10, fontWeight: 700 }}>סוגר את המשלוח</span>}
                          </div>
                          <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3, minHeight: 36, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{product.title}</span>
                          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, marginTop: "auto" }}>
                            <span style={{ fontSize: 14, fontWeight: 600 }}>{fmt(product.price)}</span>
                            <button type="button" aria-label={"הוספת " + product.title} onClick={() => site.add({ id: product.id, name: product.title, sub: productCardSub(product), price: product.price, image })} style={{ width: 32, height: 32, borderRadius: "50%", border: 0, background: "#3A2826", color: "#FFFFFF", fontSize: 18, lineHeight: 1, cursor: "pointer" }}>+</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <style>{`.oli-ship-row{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding-bottom:2px}.oli-ship-row::-webkit-scrollbar{display:none}`}</style>
                </div>
              )}
            </div>
            <div style={{ padding: "18px 24px calc(20px + env(safe-area-inset-bottom))", borderTop: "1px solid #F1E5DD", display: "flex", flexDirection: "column", gap: 14, background: "#FFFFFF" }}>
              {bundle.parts.map((part) => (
                <div key={part.label} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 14, color: "#A85A3A" }}>
                  <span>הנחת {part.label}</span>
                  <span>−{fmt(part.amount)}</span>
                </div>
              ))}
              {saleSavings > 0 ? (
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 14, background: "#F8EFE9", fontSize: 14, color: "#A85A3A", fontWeight: 600 }}>
                  <span>✓ מבצע {saleBadge} מופעל על הסל</span>
                  <span style={{ whiteSpace: "nowrap" }}>חסכת {fmt(saleSavings)}</span>
                </div>
              ) : null}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontSize: 15, color: "#5E4844" }}>סכום ביניים</span>
                <span style={{ fontFamily: FF, fontWeight: 500, fontSize: 24 }}>{fmt(total)}</span>
              </div>
              <Hx as={Link} href="/checkout" prefetch={false} onClick={site.closeCart} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#3A2826", color: "#FFFFFF", border: 0, height: 58, padding: "0 26px", borderRadius: 999, fontSize: 16, fontWeight: 600 }} hover={{ background: "#A85A3A" }}><span>למעבר לתשלום</span><span style={{ fontSize: 18 }}>←</span></Hx>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "#6E5650" }}>
                <span>משלוח ומבצעים יחושבו בקופה</span>
                <button type="button" onClick={site.closeCart} style={{ background: "transparent", color: "#3A2826", border: 0, fontSize: 13, textDecoration: "underline", padding: "4px 0" }}>המשך קנייה</button>
              </div>
            </div>
          </>
        )}
      </aside>
    </>
  );
}

const saleChip = { alignSelf: "flex-start", marginTop: 4, background: "#A85A3A", color: "#FFFFFF", borderRadius: 999, padding: "3px 9px", fontSize: 12, fontWeight: 600, lineHeight: 1.3 } as const;

const qtyBtn = { width: 32, height: 32, border: 0, borderRadius: "50%", background: "transparent", color: "#3A2826", fontSize: 16 } as const;

function backdrop(z: number, on: boolean) {
  return {
    position: "fixed" as const, inset: 0, zIndex: z, background: "rgba(42,28,26,.42)",
    backdropFilter: on ? "blur(3px)" : "none", opacity: on ? 1 : 0,
    pointerEvents: on ? ("auto" as const) : ("none" as const), transition: "opacity .45s ease",
  };
}

function panel(open: boolean, mobile: boolean, cart: boolean) {
  const base = { zIndex: cart ? 71 : 73, background: "#FFFFFF", color: "#3A2826", display: "flex", flexDirection: "column" as const };
  if (mobile) {
    return {
      ...base, position: "fixed" as const, left: 0, right: 0, bottom: 0,
      height: cart ? "88dvh" : "auto", maxHeight: "92dvh",
      borderRadius: "26px 26px 0 0", boxShadow: "0 -20px 60px rgba(42,28,26,.25)",
      transform: open ? "translateY(0)" : "translateY(104%)",
      transition: "transform .6s cubic-bezier(.32,1.2,.4,1)",
    };
  }
  return {
    ...base, position: "fixed" as const, top: 0, bottom: 0, left: 0, width: "min(440px,92vw)",
    boxShadow: "20px 0 60px rgba(42,28,26,.2)",
    transform: open ? "translateX(0)" : "translateX(-104%)",
    transition: "transform .55s cubic-bezier(.7,0,.2,1)",
  };
}

function scrollToTop() {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
}

export function Shell({ children, hello = "", quiz = null }: { children: ReactNode; hello?: string; quiz?: QuizFlow | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const site = useSite();
  const user = useOliUser();
  const first = useRef(true);

  useLayoutEffect(() => {
    if (first.current) return;
    scrollToTop();
  }, [pathname]);

  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (first.current) {
      first.current = false;
      return;
    }
    scrollToTop();
    const frame = requestAnimationFrame(scrollToTop);
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return (
    <PromoGate>
    <div dir="rtl" style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <div className="chrome-clear top" aria-hidden />
      <div className="chrome-clear bottom" aria-hidden />
      <Promo />
      <Header hello={hello} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>{children}</div>
      <SiteFooter hello={hello} />
      <SearchOverlay />
      <AccountDrawer />
      <CartDrawer />
      <A11yWidget />
      <PromoFivePercent
        hidden={pathname === "/contact" || pathname.startsWith("/checkout") || !!user || site.menu || site.search || site.account || site.cartOpen}
        onShop={() => router.push("/products")}
        flow={quiz}
      />
    </div>
    </PromoGate>
  );
}
