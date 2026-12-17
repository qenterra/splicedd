import Hint from "./hint";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FolderPlus } from "lucide-react";
import { toast } from "@heroui/react";
import { updateCollection, useCollections } from "../../collections";
import type { SpliceSample, SpliceSamplePack } from "../../splice/api";
import { t } from "../../i18n";

export default function CollectionButton({ kind, items }: { kind: "samples" | "packs", items: (SpliceSample | SpliceSamplePack)[] }) {
  const collections = useCollections();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number, left: number } | null>(null);
  useEffect(() => {
    if (!position) return;
    function dismiss(event: MouseEvent) {
      if (!trigger.current?.contains(event.target as Node) && !menu.current?.contains(event.target as Node)) setPosition(null);
    }
    function escape(event: KeyboardEvent) { if (event.key == "Escape") { setPosition(null); trigger.current?.focus(); } }
    function close() { setPosition(null); }
    document.addEventListener("mousedown", dismiss);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", close);
    return () => { document.removeEventListener("mousedown", dismiss); document.removeEventListener("keydown", escape); window.removeEventListener("resize", close); };
  }, [position]);
  return <>
    <Hint label={t("Add to collection")}><button ref={trigger} type="button" data-draggable="false" aria-label={t("Add to collection")} aria-expanded={!!position}
      onClick={() => { const rect = trigger.current?.getBoundingClientRect(); if (rect) setPosition(position ? null : { top: Math.min(rect.bottom + 4, window.innerHeight - 160), left: Math.max(8, Math.min(rect.right - 192, window.innerWidth - 200)) }); }}
      className="sample-action flex size-9 items-center justify-center rounded-full cursor-pointer hover:bg-surface-tertiary text-muted">
      <FolderPlus className="size-4" />
    </button></Hint>
    {position && createPortal(<div ref={menu} role="group" aria-label={t("Add to collection")} style={{ position: "fixed", ...position }} className="z-50 w-48 max-h-36 overflow-y-auto rounded-xl bg-surface-secondary p-2 shadow-lg border border-default">
      {collections.length ? collections.map(collection => <button key={collection.id} type="button"
        className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-surface-tertiary cursor-pointer"
        onClick={() => { void updateCollection(collection.id, kind, items, true).then(() => setPosition(null)).catch(() => toast.danger(t("Couldn't save collection"))); }}>
        {collection.name}
      </button>) : <p className="p-2 text-sm text-muted">{t("Create a collection first.")}</p>}
    </div>, document.body)}
  </>;
}
