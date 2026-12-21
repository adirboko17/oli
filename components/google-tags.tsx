"use client";

import { useEffect, useRef } from "react";
import type { GoogleTagsConfig } from "@/lib/google-events";
import { startGoogleTags } from "@/lib/google-tags";

export function GoogleTags({ config }: { config: GoogleTagsConfig | null }) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startGoogleTags(config);
  }, [config]);

  return null;
}
