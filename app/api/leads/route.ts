import { NextResponse } from "next/server";
import { loadPublicCatalog } from "@/lib/catalog";
import { productHref } from "@/lib/catalog-model";
import { builtinQuizFlow, quizRecommendation, type QuizAnswer, type QuizFlow } from "@/lib/shop-quiz";
import { loadShopQuiz, submitStoreQuiz } from "@/lib/storely-shop";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^05\d{8}$/;
const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 8;
const QUIZ_CODE = "OLI5";
const hits = new Map<string, { count: number; start: number }>();

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function answersOf(value: unknown): QuizAnswer[] {
  if (!Array.isArray(value)) return [];
  const answers: QuizAnswer[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const questionId = text(row.questionId, 25).toLowerCase();
    const choiceId = text(row.choiceId, 25).toLowerCase();
    if (!/^[a-z][a-z0-9_]{0,24}$/.test(questionId) || !/^[a-z][a-z0-9_]{0,24}$/.test(choiceId)) return [];
    answers.push({ questionId, choiceId });
    if (answers.length > 20) return [];
  }
  return answers;
}

function answerLabels(flow: QuizFlow, answers: QuizAnswer[]) {
  return answers.flatMap((answer) => {
    const question = flow.questions.find((item) => item.id === answer.questionId);
    const choice = question?.choices.find((item) => item.id === answer.choiceId);
    return question && choice ? [{ question: question.title, answer: choice.label }] : [];
  });
}

async function productLinks(ids: string[]) {
  const catalog = await loadPublicCatalog().catch(() => null);
  if (!catalog || catalog.status !== "ready") return [];
  return ids.flatMap((id) => {
    const product = catalog.catalog.products.find((item) => item.id === id || item.handle === id);
    return product ? [{ title: product.title, path: productHref(product) }] : [];
  });
}

function limited(ip: string) {
  const now = Date.now();
  const row = hits.get(ip);
  if (!row || now - row.start > WINDOW_MS) {
    hits.set(ip, { count: 1, start: now });
    return false;
  }
  row.count += 1;
  return row.count > MAX_HITS;
}

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (limited(ip)) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });

  const body = await request.json().catch(() => null);
  const name = text(body?.name, 80);
  const phone = text(body?.phone, 20).replace(/\D/g, "");
  const email = text(body?.email, 120).toLowerCase();
  const consent = body?.consent === true;
  const answers = answersOf(body?.answers);
  const weekValue = Number(body?.pregnancyWeek);
  const pregnancyWeek = Number.isInteger(weekValue) && weekValue >= 1 && weekValue <= 42 ? weekValue : null;
  const flow = (await loadShopQuiz(request.headers.get("host"))) ?? builtinQuizFlow();
  const recommended = quizRecommendation(flow, answers);
  if (!name || !PHONE_RE.test(phone) || !EMAIL_RE.test(email) || !recommended) {
    return NextResponse.json({ ok: false, error: "fields" }, { status: 400 });
  }

  const saved = await submitStoreQuiz({
    hostHeader: request.headers.get("host"),
    email,
    name,
    phone,
    answers,
    consent,
    details: {
      products: await productLinks(recommended),
      answers: answerLabels(flow, answers),
      pregnancyWeek,
    },
  });
  if (!saved.ok) console.error("quiz lead was not saved in Storely:", saved.reason);

  const key = process.env.RESEND_API_KEY;
  if (key) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || "Oli Safe Care <info@olisafecare.com>",
        to: [email],
        reply_to: "info@olisafecare.com",
        subject: "הקוד שלך ל-5% הנחה ב-Oli",
        text: `היי ${name},\nהקוד שלך להנחה של 5% על ההזמנה הראשונה: ${QUIZ_CODE}\nמזינים אותו בקופה.\n`,
      }),
    }).catch(() => null);
  }

  return NextResponse.json({ ok: true, code: QUIZ_CODE });
}
