"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { FiveRooms } from "./FiveRooms";
import "./ProEvent.css";

export type ProEventRegistration = {
  name: string; phone: string; email: string; sticker: boolean; updates: boolean;
};
export type ProEventResult = { ok: true } | { ok: false; message: string };

const SCHEDULE: { time: string; title: string; who?: string }[] = [
  { time: "10:15", title: "התכנסות, נשנושים ומינגלינג" },
  { time: "10:35", title: "דברי פתיחה", who: "הצגת המוצרים המושקים בשילב" },
  { time: "10:45", title: "איך מגדלים תינוק", who: "שלומית שוסטר" },
  { time: "11:10", title: "אישה אחת, חמישה חדרי לידה, 200 שנה", who: "פרופ׳ אייל שיינר" },
  { time: "11:30", title: "הפסקה" },
  { time: "11:45", title: "טרנדומאניה 2027", who: "מורן רוזנבאום ונטלי זהר" },
  { time: "12:25", title: "פינוקים והטבות בסניף שילב", who: "מתחת לבניין" },
];
const waze = (place: string) => `https://waze.com/ul?q=${encodeURIComponent(place)}&navigate=yes`;
// Exact map point of the car park entrance (access road from Yitzhak Rabin), not of the tower itself.
const CAR_PARK = "https://waze.com/ul?ll=32.0907165,34.8628279&navigate=yes";
const CALENDAR = `https://calendar.google.com/calendar/render?${new URLSearchParams({
  action: "TEMPLATE", text: "אירוע השקה והעשרה · Oli ומתפתחים ביחד", dates: "20270107T101500/20270107T124500",
  ctz: "Asia/Jerusalem", location: "מגדלי גלובל טאוור, פתח תקווה, קומה 19, משרדי Treedis",
})}`;
const EMPTY = { name: "", phone: "", email: "", sticker: "" as "" | "yes" | "no", updates: false };
type Key = "name" | "phone" | "email" | "sticker";
type Register = (data: ProEventRegistration) => Promise<ProEventResult>;

export function ProEventView({ onRegister, after }: { onRegister: Register; after: boolean }) {
  return (
    <main className="pe">
      <section className="pe-hero">
        <div className="pe-logos">
          <img src="/assets/logo-brown.png" alt="Oli Safe Care" />
          <span aria-hidden>×</span>
          <img src="/assets/pro-event/mit.png" alt="מתפתחים ביחד" />
        </div>
        <div className="pe-with">בשיתוף <img src="/assets/pro-event/shilav.png" alt="שילב" /></div>
        <h1>אירוע השקה והעשרה</h1>
        <p className="pe-date" dir="ltr">07.01.27</p>
        <p className="pe-when">יום חמישי, 10:15 בבוקר</p>
        <p className="pe-lead">בוקר של השראה, ידע וחיבורים לנשות ואנשי מקצוע בתחום ההריון וההורות</p>
        <a className="pe-btn" href="#register">אני רוצה להירשם</a>
        <p className="pe-personal">ההזמנה הינה אישית ואינה ניתנת להעברה</p>
      </section>

      <section className="pe-perks" aria-label="מה מחכה לכן">
        <p><b>3</b>הרצאות</p><p><b>בראנץ׳</b>ומינגלינג</p><p><b>פינוקים</b>והטבות בשילב, בסוף האירוע</p>
      </section>

      <section className="pe-talks" aria-labelledby="talks-title">
        <h2 id="talks-title">ההרצאות</h2>

        <article className="pe-talk pe-talk--baby">
          <div className="pe-art">
            <img className="pe-scene" src="/assets/pro-event/baby-carry.jpg" alt="אישה נושאת תינוק על הגב במנשא בד צבעוני" />
            <img className="pe-face" src="/assets/pro-event/shlomit.jpg" alt="שלומית שוסטר" />
          </div>
          <div className="pe-body">
            <h3>איך מגדלים תינוק</h3>
            <p className="pe-sub">מסע בין זמן לתרבות</p>
            <p>מסע מרתק בין זמן לתרבות, בשאלה מי החליט מה נכון לתינוק, ומי נחשבת אמא טובה בכל תקופה. דרך סיפורים ותמונות מפתיעות נגלה שאין דרך אחת לגדל תינוק, וכל ודאות היא זמנית.</p>
            <p className="pe-who"><b>שלומית שוסטר</b>מומחית להתפתחות תינוקות ומדריכת הורים מוסמכת</p>
          </div>
        </article>

        <article className="pe-talk pe-talk--birth">
          <div className="pe-art">
            <FiveRooms />
            <img className="pe-face" src="/assets/pro-event/eyal.jpg" alt="פרופ׳ אייל שיינר" />
          </div>
          <div className="pe-body">
            <h3>אישה אחת, חמישה חדרי לידה, 200 שנה</h3>
            <p>מסע מווינה של 1846 ועד 2050, על מה שהשתנה בלידה, על מה שאסור שישתנה, ועל ההבדל בין יותר התערבות להתערבות חכמה יותר.</p>
            <p className="pe-who"><b>פרופ׳ אייל שיינר</b>מומחה במיילדות וגינקולוגיה, מנהל החטיבה בסורוקה</p>
          </div>
        </article>

        <article className="pe-talk pe-talk--trend">
          <div className="pe-art"><img src="/assets/pro-event/trendomania.jpg" alt="נטלי זהר ומורן רוזנבאום" /></div>
          <div className="pe-body">
            <h3><mark>טרנדומאניה</mark> <span>2027</span></h3>
            <p className="pe-sub">עתיד העבודה, התוכן והשיווק</p>
            <p>מה יגרום ללקוחות לבחור דווקא בכן? איך הופכים ידע וניסיון מקצועי למותג משפיע? ולמה בעולם שמוצף בטכנולוגיה אנחנו מחפשים דווקא את האנושי?</p>
            <details>
              <summary>עוד על ההרצאה</summary>
              <p>נטלי זהר ומורן רוזנבאום, מייסדות Women AI Club, יוצאות למסע אל 2027 וחושפות את המגמות והשינויים המפתיעים שמשנים את עולמות העבודה, התוכן, השיווק וההורות.</p>
              <p>מכלי בינה מלאכותית חדשניים ליצירת תוכן ועד סוכנים דיגיטליים שיכולים לעבוד בשבילכן, לייעל את העסק ולפנות לכן יותר זמן למה שאתן באמת אוהבות לעשות.</p>
              <p>הרצאה סוחפת, מפתיעה ומלאת דוגמאות מהעולם, המותאמת לנשים מובילות בתחומן, שהקשר האנושי נמצא בלב העשייה המקצועית שלהן.</p>
              <p>כי בעידן שבו המכונות מסוגלות לעשות כמעט הכול, היכולת לייצר חיבור אנושי הופכת ליתרון הגדול ביותר שלכן.</p>
            </details>
            <p className="pe-who"><b>נטלי זהר ומורן רוזנבאום</b>מייסדות Women AI Club</p>
          </div>
        </article>
      </section>

      <section className="pe-schedule" aria-labelledby="schedule-title">
        <h2 id="schedule-title">לו״ז הבוקר</h2>
        <p className="pe-ontime">נתחיל בדיוק בזמן, ונשמח שתגיעו ב־10:15 כדי להספיק להתכבד ולהכיר.</p>
        <ol>
          {SCHEDULE.map((row) => (
            <li key={row.title}>
              <time>{row.time}</time>
              <div><b>{row.title}</b>{row.who && <span>{row.who}</span>}</div>
            </li>
          ))}
        </ol>
      </section>

      <section id="register" className="pe-register"><Form onRegister={onRegister} after={after} /></section>

      <section className="pe-arrive" aria-labelledby="arrive-title">
        <h2 id="arrive-title">איך מגיעות</h2>
        <div className="pe-place">
          <h3>מגדלי גלובל טאוור, פתח תקווה</h3>
          <p>קומה 19, משרדי Treedis<br />ברכבת הקלה: תחנת שחם, הקו האדום</p>
          <a className="pe-btn" href={CAR_PARK} target="_blank" rel="noopener">ניווט ב־Waze</a>
        </div>
        <h3>חניה</h3>
        <ul>
          <li><b>חניון גלובל טאוור, חניון הבניין</b><span>אפשר לקבל מדבקת חניה לשעתיים. החניה על בסיס מקום פנוי.</span><a href={CAR_PARK} target="_blank" rel="noopener">ניווט</a></li>
          <li><b>חניון יכין סנטר</b><span>חינם, 7 דק׳ הליכה.</span><a href={waze("חניון יכין סנטר פתח תקווה")} target="_blank" rel="noopener">ניווט</a></li>
          <li><b>חניון בסר</b><span>בתשלום, מעבר לכביש.</span><a href={waze("חניון בסר פתח תקווה")} target="_blank" rel="noopener">ניווט</a></li>
        </ul>
      </section>
    </main>
  );
}

function Form({ onRegister, after }: { onRegister: Register; after: boolean }) {
  const [v, setV] = useState(EMPTY);
  const [errs, setErrs] = useState<Partial<Record<Key, boolean>>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const change = (key: keyof typeof EMPTY) => (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setV((old) => ({ ...old, [key]: value }));
    setErrs((old) => ({ ...old, [key]: false }));
    setMessage("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const next = {
      name: v.name.trim().length < 2,
      phone: !/^0\d{8,9}$/.test(v.phone.replace(/\D/g, "")),
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim()),
      sticker: !after && !v.sticker,
    };
    setErrs(next);
    if (Object.values(next).some(Boolean)) { setMessage("יש להשלים את השדות המסומנים"); return; }
    setBusy(true);
    try {
      const result = await onRegister({ name: v.name, phone: v.phone, email: v.email, sticker: v.sticker === "yes", updates: v.updates });
      if (result.ok) setDone(true); else setMessage(result.message);
    } catch {
      setMessage("משהו השתבש. אפשר לנסות שוב בעוד רגע.");
    } finally { setBusy(false); }
  };

  if (done && after) return <div className="pe-done" role="status"><h2>תודה, הפרטים נשמרו</h2></div>;
  if (done) {
    return (
      <div className="pe-done" role="status">
        <h2>נרשמת, נתראה ב־7.1</h2>
        <p>יום חמישי, 10:15<br />מגדלי גלובל טאוור, פתח תקווה<br />קומה 19, משרדי Treedis</p>
        <a className="pe-btn" href={CALENDAR} target="_blank" rel="noopener">הוספה ליומן Google</a>
      </div>
    );
  }

  const field = (key: "name" | "phone" | "email", label: string, type: string, autoComplete: string) => (
    <label className="pe-field">{label}
      <input name={key} type={type} value={v[key]} onChange={change(key)} autoComplete={autoComplete} aria-invalid={!!errs[key]} />
    </label>
  );
  return (
    <form onSubmit={submit} noValidate>
      <h2>{after ? "השארת פרטים" : "הרשמה לאירוע"}</h2>
      {!after && <p className="pe-personal">ההזמנה הינה אישית ואינה ניתנת להעברה</p>}
      {field("name", "שם מלא", "text", "name")}
      {field("phone", "טלפון", "tel", "tel")}
      {field("email", "מייל", "email", "email")}
      {!after && <><div className="pe-choice" role="radiogroup" aria-labelledby="sticker-label">
        <p id="sticker-label">צריכה מדבקת חניה לרכב?</p>
        <div className={errs.sticker ? "pe-options is-err" : "pe-options"}>
        <label><input type="radio" name="sticker" value="yes" checked={v.sticker === "yes"} onChange={change("sticker")} />כן</label>
        <label><input type="radio" name="sticker" value="no" checked={v.sticker === "no"} onChange={change("sticker")} />לא</label>
        </div>
      </div>
      <p className="pe-note">המדבקה לשעתיים, והחניה על בסיס מקום פנוי.</p></>}
      <label className="pe-check"><input type="checkbox" checked={v.updates} onChange={change("updates")} /><span>אשמח לקבל את העדכונים וההטבות מהאירוע<small>ניתן להסיר בכל עת</small></span></label>
      {message && <p className="pe-err" role="alert">{message}</p>}
      <button className="pe-btn" disabled={busy}>{busy ? "רק רגע…" : after ? "שליחה" : "להרשמה"}</button>
      <p className="pe-note">ההרשמה משותפת לכל מארגני האירוע, והפרטים יועברו אליהם לצורך האירוע. <a href="/privacy">מדיניות הפרטיות</a></p>
    </form>
  );
}
