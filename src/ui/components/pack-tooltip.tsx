import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "../../i18n";

export default function PackTooltip({ name, cover, onOpen }: { name: string, cover: string, onOpen: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [position, setPosition] = useState<{ left: number, top: number } | null>(null);
  function hide() { if (timer.current) clearTimeout(timer.current); timer.current = null; setPosition(null); }
  function show() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const rect = button.current?.getBoundingClientRect();
      if (rect) setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 220)), top: Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 48)) });
    }, 350);
  }
  useEffect(() => {
    const dismiss = () => hide();
    window.addEventListener("blur", dismiss);
    window.addEventListener("scroll", dismiss, true);
    return () => { if (timer.current) clearTimeout(timer.current); window.removeEventListener("blur", dismiss); window.removeEventListener("scroll", dismiss, true); };
  }, []);
  return <>
    <button ref={button} type="button" onClick={() => { hide(); onOpen(); }} onMouseEnter={show} onMouseLeave={hide}
      onFocus={show} onBlur={hide} aria-label={`${t("Show samples from")}: ${name}`} data-draggable="false" className="cursor-pointer">
      <img src={cover} alt="" width={36} height={36} className="rounded-sm object-cover" draggable={false} />
    </button>
    {position && createPortal(<div role="tooltip" style={{ position: "fixed", ...position }} className="pointer-events-none z-50 max-w-52 rounded-lg bg-overlay px-3 py-2 text-xs text-foreground shadow-lg border border-default">
      {name}
    </div>, document.body)}
  </>;
}
