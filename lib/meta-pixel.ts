"use client";

import { marketingAllowed, onConsent } from "@/lib/consent";
import { googleTrack } from "@/lib/google-tags";
import type { MetaEventName, MetaPixelConfig } from "@/lib/meta-events";

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue?: unknown[][]; loaded?: boolean; version?: string; push?: unknown };

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

export type MetaEventData = {
  value?: number;
  contentIds?: string[];
  numItems?: number;
};

type Track = { name: MetaEventName; data: MetaEventData; options: { eventId?: string; browserOnly?: boolean } };

let config: MetaPixelConfig | null = null;
let started = false;
let waiting: Track[] = [];

function newEventId(name: MetaEventName) {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return `${name}.${Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")}`;
}

function loadPixel(pixelId: string) {
  if (window.fbq) return;
  const fbq: Fbq = (...args: unknown[]) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  };
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  const script = document.createElement("script");
  script.async = true;
  script.src = "https://connect.facebook.net/en_US/fbevents.js";
  document.head.appendChild(script);
  fbq("init", pixelId);
}

export function startMetaPixel(next: MetaPixelConfig | null) {
  config = next;
  started = true;
  if (next && next.events.length && marketingAllowed()) loadPixel(next.pixelId);
  onConsent((value) => {
    if (value === "essential") window.fbq?.("consent", "revoke");
    else if (window.fbq) window.fbq("consent", "grant");
    else if (config && config.events.length) loadPixel(config.pixelId);
  });
  const queued = waiting;
  waiting = [];
  for (const item of queued) sendMeta(item.name, item.data, item.options);
}

export function metaTrack(name: MetaEventName, data: MetaEventData = {}, options: { eventId?: string; browserOnly?: boolean } = {}) {
  googleTrack(name, data, options.eventId);
  sendMeta(name, data, options);
}

function sendMeta(name: MetaEventName, data: MetaEventData, options: { eventId?: string; browserOnly?: boolean }) {
  if (!started) {
    if (waiting.length < 20) waiting.push({ name, data, options });
    return;
  }
  if (!config || !config.events.includes(name) || !window.fbq || !marketingAllowed()) return;
  const eventId = options.eventId || newEventId(name);
  const params: Record<string, unknown> = {};
  if (data.value != null && Number.isFinite(data.value)) {
    params.value = Math.round(data.value * 100) / 100;
    params.currency = config.currency;
  }
  if (data.contentIds?.length) {
    params.content_ids = data.contentIds;
    params.content_type = "product";
  }
  if (data.numItems != null) params.num_items = data.numItems;
  window.fbq("track", name, params, { eventID: eventId });
  if (options.browserOnly) return;
  void fetch("/api/meta", {
    method: "POST",
    headers: { "content-type": "application/json" },
    keepalive: true,
    body: JSON.stringify({ name, eventId, url: window.location.href, value: params.value ?? null, contentIds: data.contentIds ?? [] }),
  }).catch(() => undefined);
}
