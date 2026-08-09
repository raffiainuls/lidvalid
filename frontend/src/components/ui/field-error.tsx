import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The single form-error presentation for the whole app. Every form previously
 * inlined `<p className="text-xs text-destructive">{message}</p>`: visible, but
 * red-only (nothing for a color-blind read), unannounced (no role), and not
 * tied to the field it describes.
 *
 * Pair it with `aria-invalid` + `aria-describedby={id}` on the input.
 */
export function FieldError({
  id,
  message,
  className,
}: {
  id: string;
  message?: string;
  className?: string;
}) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className={cn("flex items-center gap-1 text-xs text-destructive", className)}>
      <CircleAlert className="size-3 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
