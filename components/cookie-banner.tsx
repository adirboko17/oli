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

  const button = {
    flex: 1,
    minHeight: 46,
    padding: "0 18px",
    borderRadius: 999,
    fontSize: 15,
    fontWeight: 600,
    whiteSpace: "nowrap" as const,
  };

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-live="polite"
      aria-label="הודעה על שימוש בעוגיות"
      style={{
        position: "fixed",
        zIndex: 70,
        left: "clamp(12px,2vw,24px)",
        right: "clamp(12px,2vw,24px)",
        bottom: "clamp(12px,2vw,24px)",
        maxWidth: 440,
        marginRight: "auto",
        background: "#FFFFFF",
        color: "#3A2826",
        border: "1px solid #F1E5DD",
        borderRadius: 24,
        boxShadow: "0 24px 60px rgba(42,28,26,.22)",
        padding: "clamp(18px,3vw,24px)",
        display: "flex",
        flexDirection: "column",
        gap: 14,
        animation: "oliRise .45s cubic-bezier(.22,1,.36,1)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span aria-hidden style={{ width: 40, height: 40, flex: "none", borderRadius: "50%", background: "#FBF0E9", color: "#A85A3A", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a9 9 0 1 0 9 9 3.5 3.5 0 0 1-4-3.5A3.5 3.5 0 0 1 12 3z" />
            <circle cx="8.5" cy="10.5" r=".9" fill="currentColor" />
            <circle cx="10.5" cy="15.5" r=".9" fill="currentColor" />
            <circle cx="15" cy="14" r=".9" fill="currentColor" />
          </svg>
        </span>
        <span style={{ fontFamily: FF, fontSize: 19, fontWeight: 500 }}>רגע לפני שממשיכות</span>
      </div>
      <p style={{ fontSize: 14, lineHeight: 1.7, color: "#4E3B37", margin: 0 }}>
        אנחנו משתמשות בעוגיות כדי שהאתר יעבוד כמו שצריך, למדידת ביקורים ולהצגת פרסומות מותאמות של Google ושל Meta. אפשר לאשר הכל או רק את ההכרחיות, ולשנות את הבחירה בכל רגע בתחתית האתר.{" "}
        <Link href="/legal?tab=privacy#p4" style={{ color: "#A85A3A", textDecoration: "underline" }}>למדיניות הפרטיות</Link>
      </p>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" onClick={() => choose("all")} style={{ ...button, border: 0, background: "#3A2826", color: "#FFFFFF" }}>
          מאשרת הכל
        </button>
        <button type="button" onClick={() => choose("essential")} style={{ ...button, border: "1px solid #E6D2C6", background: "transparent", color: "#3A2826" }}>
          רק הכרחיות
        </button>
      </div>
    </div>
  );
}
