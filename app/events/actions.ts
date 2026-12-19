"use server";

import type { RegistrationData } from "@/components/events/events";
import { registerForEvent as saveRegistration } from "@/lib/event-signups";

export async function registerForEvent(data: RegistrationData) {
  const saved = await saveRegistration(data);
  if (!saved.ok) return saved;
}
