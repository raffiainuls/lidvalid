import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Shared pager for the row-level drilldown tabs. Both tabs had their own copy
 * of this block; they drifted apart on spacing and neither was announced as a
 * navigation landmark.
 */
export function Pager({
  page,
  totalPages,
  pageSize,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Navigasi halaman hasil"
      className="flex flex-wrap items-center justify-between gap-2 border-t pt-3"
    >
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Halaman <span className="font-medium tabular-nums text-foreground">{page}</span> dari{" "}
        <span className="font-medium tabular-nums text-foreground">{totalPages}</span>
        <span className="hidden sm:inline"> · {pageSize} baris per halaman</span>
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="size-3.5" /> Sebelumnya
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Berikutnya <ChevronRight className="size-3.5" />
        </Button>
      </div>
    </nav>
  );
}
