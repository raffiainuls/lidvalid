import type { ComponentType, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Tone = "default" | "pass" | "fail" | "error" | "running";

const TONE_VALUE: Record<Tone, string> = {
  default: "text-foreground",
  pass: "text-status-pass",
  fail: "text-status-fail",
  error: "text-status-error",
  running: "text-status-running",
};

const TONE_ICON: Record<Tone, string> = {
  default: "bg-muted text-muted-foreground",
  pass: "bg-status-pass-bg text-status-pass",
  fail: "bg-status-fail-bg text-status-fail",
  error: "bg-status-error-bg text-status-error",
  running: "bg-status-running-bg text-status-running",
};

/**
 * The KPI tile used by the dashboard, run detail, and config status pages --
 * all three previously carried their own near-identical `Kpi` local component
 * with slightly different padding and label casing, so the same metric looked
 * different depending on which page you reached it from.
 *
 * `to` turns the whole tile into one link target rather than a card with a
 * small link inside it, which keeps the click area well past the 44px minimum
 * and gives keyboard users a single stop instead of a nested one.
 */
export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  tone = "default",
  to,
  className,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ComponentType<{ className?: string }>;
  tone?: Tone;
  to?: string;
  className?: string;
}) {
  const body = (
    <Card
      className={cn(
        "h-full shadow-card transition-[box-shadow,border-color,transform] duration-200",
        to && "group-hover/stat:-translate-y-0.5 group-hover/stat:shadow-raised group-hover/stat:ring-primary/30",
        className,
      )}
    >
      <CardContent className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1.5">
          <p className="font-mono text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            {label}
          </p>
          <div className={cn("text-2xl leading-none font-semibold tabular-nums", TONE_VALUE[tone])}>
            {value}
          </div>
          {sub && <p className="truncate text-xs text-muted-foreground">{sub}</p>}
        </div>
        {Icon && (
          <span
            aria-hidden
            className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", TONE_ICON[tone])}
          >
            <Icon className="size-4" />
          </span>
        )}
      </CardContent>
    </Card>
  );

  if (!to) return body;

  return (
    <Link to={to} className="group/stat block rounded-xl focus-visible:outline-2">
      {body}
    </Link>
  );
}
