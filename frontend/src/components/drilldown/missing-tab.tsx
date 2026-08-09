import { Copy, SearchCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { Pager } from "@/components/drilldown/pager";
import { useRunTableRowlevel } from "@/hooks/use-runs";
import { cn } from "@/lib/utils";
import type { MissingFindingRow } from "@/lib/types";

const DIRECTION = {
  missing_in_target: {
    label: "Hilang di TARGET",
    className: "bg-status-error-bg text-status-error ring-status-error-border",
  },
  missing_in_source: {
    label: "Hilang di SOURCE",
    className: "bg-status-fail-bg text-status-fail ring-status-fail-border",
  },
} as const;

export function MissingTab({
  runId,
  runTableId,
  page,
  onPageChange,
  onCopyKeys,
}: {
  runId: number;
  runTableId: number;
  page: number;
  onPageChange: (page: number) => void;
  onCopyKeys: (kind: string) => void;
}) {
  const { data, isLoading } = useRunTableRowlevel(runId, runTableId, "missing", "", page);
  const rows = (data?.rows as MissingFindingRow[]) ?? [];

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => onCopyKeys("missing_in_target")}>
          <Copy className="size-3.5" /> Copy key: hilang di TARGET
        </Button>
        <Button size="sm" variant="outline" onClick={() => onCopyKeys("missing_in_source")}>
          <Copy className="size-3.5" /> Copy key: hilang di SOURCE
        </Button>
      </div>

      <Table containerClassName="rounded-lg border">
        <TableHeader>
            <TableRow>
              <TableHead className="w-52">Arah</TableHead>
              <TableHead>Key</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              // Skeleton rows rather than a "Memuat…" line: the table keeps its
              // height across the load, so the tab doesn't jump when data lands.
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  <TableCell>
                    <Skeleton className="h-4 w-36" />
                  </TableCell>
                  <TableCell>
                    <Skeleton className="h-4 w-full max-w-md" />
                  </TableCell>
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((f, i) => {
                const dir = DIRECTION[f.finding_type as keyof typeof DIRECTION] ?? DIRECTION.missing_in_target;
                return (
                  <TableRow key={i}>
                    <TableCell>
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset",
                          dir.className,
                        )}
                      >
                        {dir.label}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-xl truncate font-mono text-xs" title={f.row_key}>
                      {f.row_key}
                    </TableCell>
                  </TableRow>
                );
              })
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={2} className="p-0">
                  <EmptyState
                    icon={SearchCheck}
                    title="Tidak ada missing key"
                    description="Setiap baris di satu sisi punya pasangannya di sisi lain."
                  />
                </TableCell>
              </TableRow>
          )}
        </TableBody>
      </Table>

      {data && (
        <Pager
          page={data.page}
          totalPages={data.total_pages}
          pageSize={data.page_size}
          onPageChange={onPageChange}
        />
      )}
    </div>
  );
}
