import { ReactNode } from "react";
import { SearchX } from "lucide-react";

/**
 * Takes up the place of search results when there are none to display.
 */
export default function StatusMessage({ children }: {
  children: ReactNode
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8">
      <SearchX className="size-8 text-muted" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-muted">{children}</p>
      </div>
    </div>
  );
}
