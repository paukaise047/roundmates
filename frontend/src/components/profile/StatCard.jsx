import { useEffect, useRef, useState } from "react";

export default function StatCard({ value, label, isPro, info, onInfoClick }) {
  // Toggled by click/tap for the plain-info case below. Using click instead of
  // the native `title` tooltip means it works the same on mouse and touch —
  // `title` never shows up on a tap on mobile.
  const [showInfo, setShowInfo] = useState(false);
  // Points at the info button itself, so the effect below can tell whether a
  // click landed inside it (the icon, which toggles) or outside (anywhere
  // else, which should close the popover).
  const infoButtonRef = useRef(null);

  // Close the popover on any click/tap outside the info button. Only listens
  // while the popover is actually open, and cleans the listener up again —
  // otherwise every StatCard on the page would keep listening forever.
  useEffect(() => {
    if (!showInfo) return;
    function handleOutsideClick(event) {
      if (!infoButtonRef.current?.contains(event.target)) {
        setShowInfo(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("touchstart", handleOutsideClick);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("touchstart", handleOutsideClick);
    };
  }, [showInfo]);

  return (
    <div className="relative flex flex-col gap-[3px] rounded-card border border-border bg-card p-3 shadow-card sm:p-[14px_14px_16px]">
      <div className="absolute right-2 top-2 flex gap-1">
        {isPro && (
          <span className="rounded-full bg-yellow px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-gold">
            ★ Pro
          </span>
        )}
      </div>
      <span className="text-lg font-bold text-green-dark sm:text-[22px]">{value}</span>
      <span className="flex items-center gap-1 text-[10px] font-medium text-ink-muted sm:text-[11px]">
        {label}
        {info && (onInfoClick ? (
          <button
            type="button"
            onClick={onInfoClick}
            title={info}
            aria-label={info}
            className="cursor-pointer text-ink-muted inline-flex"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
            </svg>
          </button>
        ) : (
          <button
            ref={infoButtonRef}
            type="button"
            onClick={() => setShowInfo((open) => !open)}
            aria-label={info}
            // p-1 -m-1 grows the tap target beyond the tiny 13px icon without
            // shifting the icon's visible position (the negative margin cancels
            // the padding out again).
            className="relative inline-flex cursor-pointer p-1 -m-1 text-ink-muted"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
            </svg>
            {showInfo && (
              <span className="absolute left-0 top-full z-10 mt-2 w-36 rounded-md border border-border bg-white p-2 text-left text-[10px] font-normal leading-snug text-ink shadow-card">
                {info}
              </span>
            )}
          </button>
        ))}
      </span>
    </div>
  );
}