"use client";

import { useEffect, useState } from "react";
import { resolveAttachmentUrl } from "./offline-db";

export function useAttachmentUrl(url: string): string {
  const [resolved, setResolved] = useState<string>(() =>
    url.startsWith("idb://") ? "" : url
  );

  useEffect(() => {
    let active = true;
    if (!url.startsWith("idb://")) {
      setResolved(url);
      return;
    }

    resolveAttachmentUrl(url).then((objUrl) => {
      if (active) setResolved(objUrl);
    });

    return () => {
      active = false;
    };
  }, [url]);

  return resolved;
}
