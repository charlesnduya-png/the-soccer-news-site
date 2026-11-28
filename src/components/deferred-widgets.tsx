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

function shouldShowWidgets() {
  if (typeof window === "undefined") return false;
  if (window.parent !== window) return false;
  const embed = new URLSearchParams(window.location.search).get("embed");
  if (embed === "mybet" || embed === "1") return false;
  try {
    if (sessionStorage.getItem("mybet-embed") === "1") return false;
  } catch {
    /* ignore */
  }
  return true;
}

export function DeferredWidgets() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    setShow(shouldShowWidgets());
  }, []);

  if (!show) return null;

  return (
    <>
      <StatisticsFloat />
      <FootballAssistant />
      <SiteAutopilot />
    </>
  );
}
