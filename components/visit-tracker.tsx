"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { marketingAllowed } from "@/lib/consent";

export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || navigator.webdriver || !marketingAllowed()) return;
    fetch("/api/visit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname]);

  return null;
}
