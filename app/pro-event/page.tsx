import type { Metadata } from "next";
import { ProEventView } from "@/components/pro-event/ProEventView";
import { registerForProEvent } from "./actions";

const TITLE = "אירוע השקה והעשרה · 7.1.2027";
const DESCRIPTION = "בוקר של השראה, ידע וחיבורים לנשות ואנשי מקצוע בתחום ההריון וההורות.";

// Shared by link only: not in the menu or the events list, and kept out of search engines.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  robots: { index: false, follow: false },
  openGraph: { title: TITLE, description: DESCRIPTION, images: ["/assets/pro-event/share.jpg"] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: ["/assets/pro-event/share.jpg"] },
};

export default function Page() {
  const after = Date.now() > Date.parse("2027-01-07T13:00:00+02:00");
  return <ProEventView onRegister={registerForProEvent} after={after} />;
}
