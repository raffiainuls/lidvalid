import type { ComponentType } from "react";
import { Ban, Check, CircleAlert, CircleSlash, Clock, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/utils";

// Run.status values (queued|running|completed|failed|cancelled) differ from
// RunTable.status values (pending|running|pass|fail|error|skipped|cancelled)
// -- the old Jinja2 UI used the SAME `.pill {status}` CSS classes for both
// without a real mapping, so "completed"/"failed" (Run-only values) silently
// matched no color rule at all and rendered unstyled. This maps every value
// from both vocabularies onto the same 5 semantic colors on purpose.
//
// Each entry also carries an icon: status here is the single most-scanned
// signal on every table in the app, and fill-color alone excludes the ~8% of
// men with a red/green deficiency (WCAG 1.4.1, "don't convey by color alone").
// The icon rides along with the color rather than replacing it.
const STATUS_MAP: Record<
  string,
  { label: string; className: string; icon: ComponentType<{ className?: string }> | null }
> = {
  pass: {
    label: "PASS",
    className: "bg-status-pass-bg text-status-pass ring-status-pass-border",
    icon: Check,
  },
  completed: {
    label: "COMPLETED",
    className: "bg-status-pass-bg text-status-pass ring-status-pass-border",
    icon: Check,
  },
  fail: {
    label: "FAIL",
    className: "bg-status-fail-bg text-status-fail ring-status-fail-border",
    icon: TriangleAlert,
  },
  failed: {
    label: "FAILED",
    className: "bg-status-fail-bg text-status-fail ring-status-fail-border",
    icon: TriangleAlert,
  },
  error: {
    label: "ERROR",
    className: "bg-status-error-bg text-status-error ring-status-error-border",
    icon: X,
  },
  running: {
    // No icon -- the animated dot below carries the meaning, and a spinner
    // next to it would be two competing "in progress" signals.
    label: "RUNNING",
    className: "bg-status-running-bg text-status-running ring-status-running-border",
    icon: null,
  },
  queued: {
    label: "QUEUED",
    className: "bg-status-off-bg text-status-off ring-status-off-border",
    icon: Clock,
  },
  pending: {
    label: "PENDING",
    className: "bg-status-off-bg text-status-off ring-status-off-border",
    icon: Clock,
  },
  cancelled: {
    label: "CANCELLED",
    className: "bg-status-off-bg text-status-off ring-status-off-border",
    icon: Ban,
  },
  skipped: {
    label: "SKIPPED",
    className: "bg-status-off-bg text-status-off ring-status-off-border",
    icon: CircleSlash,
  },
};

const FALLBACK = {
  className: "bg-status-off-bg text-status-off ring-status-off-border",
  icon: CircleAlert,
};

export function StatusBadge({
  status,
  label,
  className,
  /** `sm` drops the icon and tightens padding -- for the dense history strips
   *  on the config-status page where a dozen pills sit in one cell. */
  size = "default",
}: {
  status: string;
  /** Override the displayed text while keeping the status's color (e.g. Connection's own "Belum diuji"/"OK"/"Gagal" vocabulary). */
  label?: string;
  className?: string;
  size?: "default" | "sm";
}) {
  const entry = STATUS_MAP[status] ?? { label: status.toUpperCase(), ...FALLBACK };
  const Icon = entry.icon;
  const text = (label ?? entry.label).toUpperCase();
  const compact = size === "sm";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ring-1 ring-inset transition-colors",
        compact ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]",
        entry.className,
        className,
      )}
    >
      {status === "running" && !compact && (
        <span
          aria-hidden
          className="size-1.5 shrink-0 rounded-full bg-current animate-pulse-dot"
        />
      )}
      {Icon && !compact && <Icon className="size-3 shrink-0" aria-hidden />}
      {text}
    </span>
  );
}
