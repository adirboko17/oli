import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { getEvent, type RegistrationData } from "@/components/events/events";
import { loadPublicEvents } from "@/lib/cms-events";
import { STORE_ID } from "@/lib/store";

export type EventNotify = { email: string; createdAt: string };

const notifyFile = path.join(process.cwd(), ".data", "event-notify.json");
let notifyCache: EventNotify[] | null = null;
let queue = Promise.resolve();

function run<T>(fn: () => Promise<T>) {
  const next = queue.then(fn, fn);
  queue = next.then(() => undefined, () => undefined);
  return next;
}

async function readJson<T>(file: string, cache: T[] | null) {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(await fs.readFile(file, "utf8"));
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [] as T[];
  }
}

async function writeJson(file: string, rows: unknown[]) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(rows));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^0\d{8,9}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALREADY = "כבר נרשמת לאירוע הזה";

type StorelyAnswer = { ok?: boolean; reason?: string; pending?: boolean };

async function saveInStorely(body: Record<string, unknown>): Promise<StorelyAnswer | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  try {
    const response = await fetch(`${url}/rest/v1/rpc/register_store_event`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      console.error("event registration was not saved", response.status);
      return null;
    }
    const data = await response.json().catch(() => null);
    return data && typeof data === "object" ? data as StorelyAnswer : null;
  } catch {
    console.error("event registration was not saved");
    return null;
  }
}

export async function registerForEvent(data: RegistrationData) {
  const event = getEvent(await loadPublicEvents(), data.eventSlug);
  if (!event || event.status !== "open") return { ok: false as const, message: "ההרשמה למפגש הזה סגורה." };
  if (event.price > 0) return { ok: false as const, message: "התשלום למפגש הזה עדיין לא זמין באתר. אפשר לפנות אלינו ונשלים את ההרשמה." };
  const fullName = data.fullName.trim().slice(0, 80);
  const phone = data.phone.replace(/\D/g, "");
  const email = data.email.trim().toLowerCase().slice(0, 120);
  if (fullName.length < 2 || !PHONE_RE.test(phone) || !EMAIL_RE.test(email) || !data.acceptTerms) {
    return { ok: false as const, message: "יש להשלים את השדות המסומנים" };
  }
  const pregnant = data.stage === "pregnant";
  const dueDate = pregnant && data.dueDate && DATE_RE.test(data.dueDate) ? data.dueDate : null;
  const week = pregnant && typeof data.pregnancyWeek === "number" && data.pregnancyWeek >= 4 && data.pregnancyWeek <= 42 ? data.pregnancyWeek : null;
  const babyBirthDate = data.stage === "born" && data.babyBirthDate && DATE_RE.test(data.babyBirthDate) ? data.babyBirthDate : null;
  if (pregnant ? !dueDate && week == null : !babyBirthDate) {
    return { ok: false as const, message: "יש להשלים את השדות המסומנים" };
  }

  const saved = await saveInStorely({
    target_store: STORE_ID,
    event_slug: event.slug,
    full_name: fullName,
    phone,
    email,
    stage: pregnant ? "pregnant" : "gave_birth",
    due_date: dueDate,
    pregnancy_week: dueDate ? null : week,
    baby_birth_date: babyBirthDate,
    terms_accepted: true,
    marketing_consent: Boolean(data.marketing),
  });
  if (!saved) return { ok: false as const, message: "משהו השתבש. נסי שוב בעוד רגע." };
  if (saved.ok === true) return { ok: true as const, created: true };
  if (saved.reason === ALREADY) return { ok: true as const, created: false };
  return { ok: false as const, message: saved.reason || "ההרשמה למפגש הזה סגורה." };
}

export function saveEventNotify(email: string) {
  return run(async () => {
    const clean = email.trim().toLowerCase().slice(0, 120);
    if (!EMAIL_RE.test(clean)) return false;
    const rows = await readJson<EventNotify>(notifyFile, notifyCache);
    notifyCache = rows;
    if (!rows.some((row) => row.email === clean)) {
      rows.push({ email: clean, createdAt: new Date().toISOString() });
      await writeJson(notifyFile, rows);
    }
    return true;
  });
}
