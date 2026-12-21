"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { OPEN_CONSENT_EVENT, readConsent, saveConsent, type Consent } from "@/lib/consent";
import { FF } from "@/lib/format";

export function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!readConsent()) setOpen(true);
    const show = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, show);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, show);
  }, []);

  if (!open) return null;

  function choose(value: Consent) {
    saveConsent(value);
    setOpen(false);
  }

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-live="polite"
      aria-label="הודעה על שימוש בעוגיות"
      className="cookie-banner"
    >
      <div className="cookie-banner__head">
        <span aria-hidden className="cookie-banner__icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a9 9 0 1 0 9 9 3.5 3.5 0 0 1-4-3.5A3.5 3.5 0 0 1 12 3z" />
            <circle cx="8.5" cy="10.5" r=".9" fill="currentColor" />
            <circle cx="10.5" cy="15.5" r=".9" fill="currentColor" />
            <circle cx="15" cy="14" r=".9" fill="currentColor" />
          </svg>
        </span>
        <span className="cookie-banner__title" style={{ fontFamily: FF }}>רגע לפני שממשיכות</span>
      </div>
      <p className="cookie-banner__text">
        אנחנו משתמשות בעוגיות כדי שהאתר יעבוד כמו שצריך, למדידת ביקורים ולהצגת פרסומות מותאמות של Google ושל Meta. אפשר לאשר הכל או רק את ההכרחיות, ולשנות את הבחירה בכל רגע בתחתית האתר.{" "}
        <Link href="/legal?tab=privacy#p4" className="cookie-banner__link">למדיניות הפרטיות</Link>
      </p>
      <div className="cookie-banner__actions">
        <button type="button" onClick={() => choose("all")} className="cookie-banner__btn is-primary">
          מאשרת הכל
        </button>
        <button type="button" onClick={() => choose("essential")} className="cookie-banner__btn">
          רק הכרחיות
        </button>
      </div>
    </div>
  );
}
