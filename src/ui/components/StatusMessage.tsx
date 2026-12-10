import { ReactNode } from "react";
import { SearchX } from "lucide-react";

/**
 * Takes up the place of search results when there are none to display.
 */
export default function StatusMessage({ details, children }: {
  details?: string,
  children: ReactNode
}) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-8">
      <SearchX className="size-8 text-muted" aria-hidden="true" />
      <div className="space-y-1">
        <p className="text-muted">{children}</p>
        { details != null && <p className="text-sm text-muted/75 max-w-xl">{details}</p> }
      </div>
    </div>
  );
}
