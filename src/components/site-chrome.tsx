"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

/** Hide public chrome on admin routes. */
export function HideOnAdmin({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) return null;
  return children;
}

/** Hide soccer.co.ke header/footer chrome when embedded inside MyBet News. */
export function HideOnMyBetEmbed({ children }: { children: ReactNode }) {
  const searchParams = useSearchParams();
  const [hide, setHide] = useState(false);

  useEffect(() => {
    const embed = searchParams.get("embed");
    if (embed === "mybet" || embed === "1") {
      try {
        sessionStorage.setItem("mybet-embed", "1");
      } catch {
        /* ignore */
      }
      document.documentElement.dataset.mybetEmbed = "1";
      setHide(true);
      return;
    }

    try {
      const stored = sessionStorage.getItem("mybet-embed") === "1";
      const inIframe = window.parent !== window;
      if (stored && inIframe) {
        document.documentElement.dataset.mybetEmbed = "1";
        setHide(true);
        return;
      }
    } catch {
      /* ignore */
    }

    setHide(false);
  }, [searchParams]);

  if (hide) return null;
  return children;
}
