"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { MetaPixelConfig } from "@/lib/meta-events";
import { metaTrack, startMetaPixel } from "@/lib/meta-pixel";

export function MetaPixel({ config }: { config: MetaPixelConfig | null }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startMetaPixel(config);
  }, [config]);

  useEffect(() => {
    metaTrack("PageView");
  }, [pathname, search]);

  return null;
}
