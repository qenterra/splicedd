import type { ComponentType, ReactNode } from "react";
import { SearchX } from "lucide-react";

type Icon = ComponentType<{ className?: string, "aria-hidden"?: boolean }>;

export function EmptyState({ icon: Icon = SearchX, children, detail }: { icon?: Icon, children: ReactNode, detail?: ReactNode }) {
  return <div className="flex min-h-56 flex-1 flex-col items-center justify-center px-6 py-12 text-center" role="status">
    <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-surface-secondary text-muted"><Icon className="size-6" aria-hidden /></div>
    <p className="max-w-sm text-sm font-medium leading-6">{children}</p>
    <p className="mt-1 min-h-6 max-w-sm text-sm leading-6 text-muted">{detail}</p>
  </div>;
}

export function LoadingState({ children, layout = "rows" }: { children: ReactNode, layout?: "rows" | "cards" }) {
  return <div className="library-panel flex-1 min-h-0 mt-2 bg-surface p-6" role="status" aria-live="polite" aria-busy="true">
    <p className="mb-5 text-sm text-muted">{children}</p>
    {layout == "cards" ? <div aria-hidden className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
      {[0, 1, 2, 3].map(i => <div key={i} className="animate-pulse p-2"><div className="aspect-square rounded-lg bg-surface-secondary" /><div className="mt-3 h-3 w-3/4 rounded-full bg-surface-secondary" /><div className="mt-2 h-3 w-1/2 rounded-full bg-surface-secondary" /></div>)}
    </div> : <div aria-hidden className="space-y-3">
      {[0, 1, 2, 3, 4].map(i => <div key={i} className="flex animate-pulse items-center gap-4 rounded-lg p-3"><div className="size-9 shrink-0 rounded-lg bg-surface-secondary" /><div className="flex-1 space-y-2"><div className="h-3 w-2/5 rounded-full bg-surface-secondary" /><div className="h-2 w-1/4 rounded-full bg-surface-secondary" /></div></div>)}
    </div>}
  </div>;
}

export default function StatusMessage({ children }: { children: ReactNode }) {
  return <div className="library-panel flex-1 mt-2 bg-surface"><EmptyState>{children}</EmptyState></div>;
}
