import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one place a page title is defined. Before this, every page hand-rolled
 * `<h1 className="text-2xl font-semibold tracking-tight">` plus an ad-hoc
 * `-mt-4` subtitle paragraph, which meant the gap between title and subtitle
 * differed per page and the subtitle wasn't tied to the heading for screen
 * readers. Actions collapse under the title on narrow screens instead of
 * forcing the header into a horizontal scroll.
 */
export function PageHeader({
  title,
  description,
  actions,
  badge,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Buttons / selects for this page, right-aligned on wide screens. */
  actions?: ReactNode;
  /** Inline status pill rendered next to the title. */
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          {/* min-w-0: without it a flex item refuses to shrink below its content
              width, so `truncate` never engages and a long table name pushes the
              status badge off the row instead of ellipsing. */}
          <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight sm:text-2xl">{title}</h1>
          {badge}
        </div>
        {description && (
          <p className="text-sm text-balance text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 lg:shrink-0">{actions}</div>}
    </header>
  );
}
