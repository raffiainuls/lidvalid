import { useEffect, useState } from "react";
import { CircleAlert, ClipboardCheck, ClipboardCopy } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Status = { tone: "ok" | "warn"; message: string } | null;

async function tryClipboardCopy(text: string): Promise<Status> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return { tone: "ok", message: "Disalin ke clipboard." };
    } catch {
      return {
        tone: "warn",
        message: "Auto-copy gagal (perlu HTTPS/localhost) — teks sudah ditampilkan, tinggal Ctrl+C.",
      };
    }
  }
  return { tone: "warn", message: "Teks sudah ditampilkan, tinggal Ctrl+C." };
}

/** Backs the "Copy key bermasalah" buttons on Missing Keys / Value Diffs —
 * fetches EVERY matching key (not just the current page) as a paste-ready
 * SQL value list. Escape-to-close and backdrop-click come free from Radix
 * Dialog, unlike the old hand-rolled modal's manual keydown listener. */
export function CopyKeysDialog({
  open,
  onOpenChange,
  url,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string | null;
}) {
  const [text, setText] = useState("");
  const [status, setStatus] = useState<Status>(null);

  useEffect(() => {
    if (!open || !url) return;
    let cancelled = false;
    setText("Memuat…");
    setStatus(null);
    fetch(url, { credentials: "include" })
      .then((r) => r.text())
      .then(async (t) => {
        if (cancelled) return;
        setText(t);
        setStatus(await tryClipboardCopy(t));
      })
      .catch(() => {
        if (cancelled) return;
        setText("");
        setStatus({ tone: "warn", message: "Gagal memuat key dari server." });
      });
    return () => {
      cancelled = true;
    };
  }, [open, url]);

  const StatusIcon = status?.tone === "ok" ? ClipboardCheck : CircleAlert;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardCopy className="size-4 text-primary" aria-hidden />
            Key bermasalah
          </DialogTitle>
          <DialogDescription>
            Siap tempel ke{" "}
            <span className="rounded bg-muted px-1 py-0.5 font-mono text-xs">WHERE … IN (…)</span>.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          readOnly
          rows={10}
          value={text}
          aria-label="Daftar key bermasalah"
          // shadcn's Textarea defaults to `field-sizing-content`, which
          // grows the box to fit ALL content (thousands of keys) instead of
          // respecting `rows` -- override back to a fixed, scrollable box.
          className="max-h-64 resize-none overflow-y-auto font-mono text-xs [field-sizing:fixed]"
          onFocus={(e) => e.currentTarget.select()}
        />
        <DialogFooter className="items-center sm:justify-between">
          {status ? (
            <span
              role="status"
              className={cn(
                "flex items-center gap-1.5 text-xs",
                status.tone === "ok" ? "text-status-pass" : "text-status-fail",
              )}
            >
              <StatusIcon className="size-3.5 shrink-0" aria-hidden />
              {status.message}
            </span>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Tutup
            </Button>
            <Button onClick={async () => setStatus(await tryClipboardCopy(text))}>
              <ClipboardCopy className="size-4" /> Salin ke Clipboard
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
