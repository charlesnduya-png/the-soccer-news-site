"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

/** Floating Statistics TV launcher — bottom-right, above Coach Bolt. */
export function StatisticsFloat() {
  const [open, setOpen] = useState(false);
  const hideTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
    };
  }, []);

  function showComingSoon() {
    setOpen(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setOpen(false), 2600);
  }

  return (
    <div className="statistics-float-wrap">
      {open ? (
        <div className="statistics-float__pop" role="status" aria-live="polite">
          Coming soon
          <span className="statistics-float__pop-dot" aria-hidden />
        </div>
      ) : null}
      <button
        type="button"
        className="statistics-float"
        aria-label="Statistics — coming soon"
        title="Coming soon"
        onClick={showComingSoon}
      >
        <Image
          src="/statistics-tv.png"
          alt=""
          width={56}
          height={56}
          className="statistics-float__img"
          unoptimized
          aria-hidden
        />
      </button>
    </div>
  );
}
