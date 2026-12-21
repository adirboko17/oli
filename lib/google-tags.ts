"use client";

import { marketingAllowed, onConsent } from "@/lib/consent";
import type { MetaEventName } from "@/lib/meta-events";
import type { GoogleEventName, GoogleTagsConfig } from "@/lib/google-events";
import type { MetaEventData } from "@/lib/meta-pixel";

declare global {
  interface Window {
    dataLayer?: unknown[];
    storelyGtagLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

// GTM treats gtag() commands in its dataLayer as events, so direct GA4/Ads
// commands get their own layer or every GTM trigger fires twice.
const GTAG_LAYER = "storelyGtagLayer";

const NAMES: Record<MetaEventName, GoogleEventName> = {
  PageView: "page_view",
  ViewContent: "view_item",
  AddToCart: "add_to_cart",
  InitiateCheckout: "begin_checkout",
  Purchase: "purchase",
};

type Track = { name: MetaEventName; data: MetaEventData; eventId?: string };

let config: GoogleTagsConfig | null = null;
let started = false;
let waiting: Track[] = [];

function loadScript(src: string) {
  const script = document.createElement("script");
  script.async = true;
  script.src = src;
  document.head.appendChild(script);
}

// Scripts added through innerHTML never run, so each one is rebuilt as a new element.
function injectHtml(html: string, target: HTMLElement) {
  if (!html.trim()) return;
  const template = document.createElement("template");
  template.innerHTML = html;
  for (const node of Array.from(template.content.childNodes)) {
    if (node instanceof HTMLScriptElement) {
      const script = document.createElement("script");
      for (const attribute of Array.from(node.attributes)) script.setAttribute(attribute.name, attribute.value);
      script.text = node.text;
      target.appendChild(script);
    } else {
      target.appendChild(node);
    }
  }
}

function consentState(granted: boolean) {
  const state = granted ? "granted" : "denied";
  return { ad_storage: state, ad_user_data: state, ad_personalization: state, analytics_storage: state };
}

// Consent is a gtag command both GTM and gtag.js must see, so it goes into both layers.
function pushConsent(kind: "default" | "update", granted: boolean) {
  const state = consentState(granted);
  for (const layer of [window.dataLayer, window[GTAG_LAYER]]) {
    (function consent(..._args: unknown[]) {
      layer!.push(arguments);
    })("consent", kind, state);
  }
}

let loaded = false;

function loadTags(next: GoogleTagsConfig) {
  if (loaded) return;
  loaded = true;
  window.dataLayer = window.dataLayer || [];
  window[GTAG_LAYER] = window[GTAG_LAYER] || [];
  if (!window.gtag) {
    // gtag.js reads the Arguments object itself, so this must not be an arrow function or an array.
    window.gtag = function gtag() {
      window[GTAG_LAYER]!.push(arguments);
    };
  }
  pushConsent("default", true);
  if (next.gtm) {
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    loadScript(`https://www.googletagmanager.com/gtm.js?id=${next.gtm}`);
  }
  const tagIds = [next.ga4?.id, next.gads].filter((id): id is string => Boolean(id));
  if (tagIds.length) {
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${tagIds[0]}&l=${GTAG_LAYER}`);
    window.gtag("js", new Date());
    if (next.ga4) window.gtag("config", next.ga4.id, { send_page_view: false });
    if (next.gads) window.gtag("config", next.gads);
  }
  if (next.code) {
    injectHtml(next.code.head, document.head);
    injectHtml(next.code.body, document.body);
  }
}

export function startGoogleTags(next: GoogleTagsConfig | null) {
  config = next;
  started = true;
  if (next && marketingAllowed()) loadTags(next);
  onConsent((value) => {
    if (value === "essential") {
      if (loaded) pushConsent("update", false);
    } else if (loaded) {
      pushConsent("update", true);
    } else if (config) {
      loadTags(config);
    }
  });
  const queued = waiting;
  waiting = [];
  for (const item of queued) googleTrack(item.name, item.data, item.eventId);
}

export function googleTrack(name: MetaEventName, data: MetaEventData = {}, eventId?: string) {
  if (!started) {
    if (waiting.length < 20) waiting.push({ name, data, eventId });
    return;
  }
  if (!loaded || !marketingAllowed()) return;
  if (!config || (!config.gtm && !config.ga4 && !config.gads)) return;
  const event = NAMES[name];
  const params: Record<string, unknown> = {};
  if (event === "page_view") {
    params.page_location = window.location.href;
    params.page_title = document.title;
  } else {
    params.currency = config.currency;
    if (data.value != null && Number.isFinite(data.value)) params.value = Math.round(data.value * 100) / 100;
    if (data.contentIds?.length) {
      const quantity = data.contentIds.length === 1 && data.numItems != null ? data.numItems : 1;
      params.items = data.contentIds.map((id) => ({ item_id: id, quantity }));
    }
    if (event === "purchase" && eventId) params.transaction_id = eventId;
  }
  if (config.gtm) {
    if (event !== "page_view") window.dataLayer!.push({ ecommerce: null });
    window.dataLayer!.push(event === "page_view" ? { event, ...params } : { event, ecommerce: params });
  }
  const toGa4 = config.ga4 && config.ga4.events.includes(event);
  if (window.gtag && (toGa4 || (config.gads && event === "purchase"))) {
    const sendTo = [toGa4 ? config.ga4!.id : null, config.gads && event === "purchase" ? config.gads : null].filter(Boolean);
    window.gtag("event", event, { ...params, send_to: sendTo });
  }
}
