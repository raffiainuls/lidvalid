import { Link } from "react-router-dom";
import { Construction, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PlaceholderPage({ title, note }: { title: string; note?: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Construction className="size-7" aria-hidden />
      </span>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="max-w-sm text-sm text-balance text-muted-foreground">
        {note ?? "Halaman ini sedang dibangun di fase berikutnya dari migrasi UI."}
      </p>
      {/* A dead end with no way out was the previous state -- a 404 inside the
          app shell still needs one obvious route back. */}
      <Button variant="outline" className="mt-2" asChild>
        <Link to="/dashboard">
          <LayoutDashboard className="size-4" /> Kembali ke Dashboard
        </Link>
      </Button>
    </div>
  );
}
