import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** A short, non-interactive hint that never traps the pointer. */
export default function Hint({ label, children }: { label: string, children: ReactNode }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState<{ left: number, top: number, below: boolean } | null>(null);
  function hide() { if (timer.current) clearTimeout(timer.current); timer.current = null; setPosition(null); }
  function show() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const rect = anchor.current?.getBoundingClientRect();
      if (rect) setPosition({ left: Math.max(110, Math.min(rect.left + rect.width / 2, window.innerWidth - 110)), top: rect.top < 48 ? rect.bottom + 8 : rect.top - 8, below: rect.top < 48 });
    }, 350);
  }
  useEffect(() => {
    window.addEventListener("blur", hide); window.addEventListener("scroll", hide, true);
    return () => { if (timer.current) clearTimeout(timer.current); window.removeEventListener("blur", hide); window.removeEventListener("scroll", hide, true); };
  }, []);
  return <>
    <span ref={anchor} data-draggable="false" className="inline-flex shrink-0" onMouseEnter={show} onMouseLeave={hide}
      onFocus={show} onBlur={hide} onClick={hide}>{children}</span>
    {position && createPortal(<span role="tooltip" style={{ position: "fixed", left: position.left, top: position.top, transform: position.below ? "translate(-50%, 0)" : "translate(-50%, -100%)" }}
      className="pointer-events-none z-50 whitespace-nowrap rounded-lg border border-default bg-overlay px-2.5 py-1.5 text-xs text-foreground shadow-lg">{label}</span>, document.body)}
  </>;
}
