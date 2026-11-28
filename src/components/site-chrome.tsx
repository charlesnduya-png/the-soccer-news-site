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
    const inIframe = window.parent !== window;
    const shouldHide =
      embed === "mybet" || embed === "1" || inIframe;

    if (shouldHide) {
      try {
        sessionStorage.setItem("mybet-embed", "1");
      } catch {
        /* ignore */
      }
      document.documentElement.dataset.mybetEmbed = "1";
      document.documentElement.classList.add("mybet-embed");
      setHide(true);
      return;
    }

    setHide(false);
  }, [searchParams]);

  if (hide) return null;
  return children;
}
