"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

/** Heavy widgets load after first paint so the page feels faster. */
const FootballAssistant = dynamic(
  () =>
    import("@/components/football-assistant").then((mod) => mod.FootballAssistant),
  { ssr: false, loading: () => null }
);

const SiteAutopilot = dynamic(
  () => import("@/components/site-autopilot").then((mod) => mod.SiteAutopilot),
  { ssr: false, loading: () => null }
);

const StatisticsFloat = dynamic(
  () =>
    import("@/components/statistics-float").then((mod) => mod.StatisticsFloat),
  { ssr: false, loading: () => null }
);

export function DeferredWidgets() {
  const [allow, setAllow] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const embed = params.get("embed");
    const inFrame = window.parent !== window;
    if (embed === "mybet" || embed === "1" || inFrame) {
      setAllow(false);
      return;
    }
    setAllow(true);
  }, []);

  if (!allow) return null;

  return (
    <>
      <StatisticsFloat />
      <FootballAssistant />
      <SiteAutopilot />
    </>
  );
}
