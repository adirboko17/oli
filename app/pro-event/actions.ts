"use server";

import { headers } from "next/headers";
import { submitPopupLead } from "@/lib/storely-shop";
import type { ProEventRegistration, ProEventResult } from "@/components/pro-event/ProEventView";

// Storely form that holds the registrations.
const STORELY_FORM_ID: string = "9365cb46-adeb-44f5-bd9a-ac83ed3aef63";
// Stays open a few days after the event for guests who register late.
const CLOSES_AT = Date.parse("2027-01-10T23:59:59+02:00");
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FAILED = "ההרשמה לא נשמרה. אפשר לנסות שוב או לכתוב לנו ל־info@olisafecare.com";

const clean = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

async function mailOffice(lines: string[], replyTo: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "Oli Safe Care <info@olisafecare.com>",
        to: ["info@olisafecare.com"],
        reply_to: replyTo,
        subject: "כנס 7.1 · הרשמה חדשה",
        text: lines.join("\n"),
      }),
      signal: AbortSignal.timeout(8000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function registerForProEvent(data: ProEventRegistration): Promise<ProEventResult> {
  if (Date.now() > CLOSES_AT) return { ok: false, message: "ההרשמה לאירוע נסגרה." };
  const name = clean(data?.name, 80);
  const phone = clean(data?.phone, 20).replace(/\D/g, "");
  const email = clean(data?.email, 120).toLowerCase();
  if (name.length < 2 || !/^0\d{8,9}$/.test(phone) || !EMAIL_RE.test(email) || typeof data?.sticker !== "boolean") {
    return { ok: false, message: "יש להשלים את השדות המסומנים" };
  }
  const yes = (value: unknown) => (value === true ? "כן" : "לא");
  const sticker = yes(data.sticker);
  const updates = yes(data.updates);

  // Local preview only: show the thank-you screen without saving or sending anything.
  if (process.env.NODE_ENV === "development") return { ok: true };

  const [stored, mailed] = await Promise.all([
    STORELY_FORM_ID
      ? submitPopupLead({
          hostHeader: (await headers()).get("host"),
          popupId: STORELY_FORM_ID,
          pagePath: "/pro-event",
          fields: { name, phone, email, parking_sticker: sticker, mail_updates: updates },
        })
      : null,
    mailOffice([
      `שם: ${name}`, `טלפון: ${phone}`, `אימייל: ${email}`, `מדבקת חניה: ${sticker}`,
      `אישור דיוור: ${updates}`,
    ], email),
  ]);
  // Only confirm a registration that reached at least one place.
  if (stored?.ok || mailed) return { ok: true };
  return { ok: false, message: stored?.reason || FAILED };
}
