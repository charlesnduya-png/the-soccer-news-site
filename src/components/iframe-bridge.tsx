"use client";

import { useEffect } from "react";

/** Hide soccer chrome in embeds + ping parent (MyBet / Shopify). */
export function IframeBridge() {
  useEffect(() => {
    if (window.parent === window) return;

    document.documentElement.dataset.mybetEmbed = "1";
    try {
      sessionStorage.setItem("mybet-embed", "1");
    } catch {
      /* ignore */
    }

    const ping = () => {
      window.parent.postMessage({ type: "SOCCER_HUB_READY" }, "*");
    };

    ping();
    const timer = window.setInterval(ping, 2000);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
