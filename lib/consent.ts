"use client";

export type Consent = "all" | "essential";

const KEY = "oli-consent";
const EVENT = "oli-consent";
export const OPEN_CONSENT_EVENT = "oli-consent-open";

export function readConsent(): Consent | null {
  try {
    const value = localStorage.getItem(KEY);
    return value === "all" || value === "essential" ? value : null;
  } catch {
    return null;
  }
}

// Marketing runs until the visitor opts out (Israeli notice-and-opt-out model).
export function marketingAllowed() {
  return readConsent() !== "essential";
}

export function saveConsent(value: Consent) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* private mode: the choice lasts for this page only */
  }
  window.dispatchEvent(new CustomEvent<Consent>(EVENT, { detail: value }));
}

export function onConsent(listener: (value: Consent) => void) {
  const handler = (event: Event) => listener((event as CustomEvent<Consent>).detail);
  window.addEventListener(EVENT, handler);
  return () => window.removeEventListener(EVENT, handler);
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_CONSENT_EVENT));
}
