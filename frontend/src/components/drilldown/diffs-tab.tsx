import { Copy, GitCompare, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import type { DiffFindingRow } from "@/lib/types";

const ALL_COLUMNS = "__all__";

export function DiffsTab({
  runId,
  runTableId,
  diffColumns,
  diffColumnCounts,
  totalDiffCount,
  selectedColumn,
  onColumnChange,
  page,
  onPageChange,
  onCopyKeys,
}: {
  runId: number;
  runTableId: number;
  diffColumns: string[];
  diffColumnCounts: Record<string, number>;
  totalDiffCount: number;
  selectedColumn: string;
  onColumnChange: (column: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  onCopyKeys: (kind: string, column?: string) => void;
}) {
  const { data, isLoading } = useRunTableRowlevel(runId, runTableId, "diffs", selectedColumn, page);
  const rows = (data?.rows as DiffFindingRow[]) ?? [];

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-2">
        {diffColumns.length > 0 && (
          <div className="grid gap-1.5">
            {/* Was a bare <label> with no htmlFor -- clicking it did nothing and
                screen readers never tied it to the select. */}
            <Label htmlFor="diff-column-filter" className="text-xs text-muted-foreground">
              Filter kolom
            </Label>
            <div className="flex items-center gap-1.5">
              <Select
                value={selectedColumn || ALL_COLUMNS}
                onValueChange={(v) => onColumnChange(v === ALL_COLUMNS ? "" : v)}
              >
                <SelectTrigger id="diff-column-filter" className="w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_COLUMNS}>Semua kolom ({totalDiffCount})</SelectItem>
                  {diffColumns.map((col) => (
                    <SelectItem key={col} value={col}>
                      {col} ({diffColumnCounts[col] ?? 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selectedColumn && (
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Hapus filter kolom"
                  onClick={() => onColumnChange("")}
                >
                  <X className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}
        <Button
          size="sm"
          variant="outline"
          onClick={() => onCopyKeys("value_diff", selectedColumn || undefined)}
        >
          <Copy className="size-3.5" />
          Copy key yang differing{selectedColumn ? ` (kolom: ${selectedColumn})` : " (semua kolom, distinct)"}
        </Button>
      </div>

      <Table containerClassName="rounded-lg border">
        <TableHeader>
            <TableRow>
              <TableHead>Key</TableHead>
              <TableHead>Kolom</TableHead>
              <TableHead>Nilai Source</TableHead>
              <TableHead>Nilai Target</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i} className="hover:bg-transparent">
                  {Array.from({ length: 4 }).map((__, j) => (
                    <TableCell key={j}>
                      <Skeleton className="h-4 w-full min-w-20" />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : rows.length ? (
              rows.map((f, i) => (
                <TableRow key={i}>
                  <TableCell className="max-w-64 truncate font-mono text-xs" title={f.row_key}>
                    {f.row_key}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium">{f.column_name}</TableCell>
                  {/* Source and target are tinted differently because on a wide
                      row it is otherwise easy to read the wrong side's value
                      and "fix" the column that was already correct. */}
                  <TableCell
                    className="max-w-64 truncate rounded bg-status-running-bg/40 font-mono text-xs text-status-running"
                    title={f.source_value ?? undefined}
                  >
                    {f.source_value}
                  </TableCell>
                  <TableCell
                    className="max-w-64 truncate rounded bg-status-fail-bg/40 font-mono text-xs text-status-fail"
                    title={f.target_value ?? undefined}
                  >
                    {f.target_value}
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={4} className="p-0">
                  <EmptyState
                    icon={GitCompare}
                    title={selectedColumn ? "Tidak ada value diff untuk kolom ini" : "Tidak ada value diff"}
                    description={
                      selectedColumn
                        ? "Coba pilih kolom lain, atau hapus filter untuk melihat semua kolom."
                        : "Semua baris yang key-nya cocok punya nilai yang sama di kedua sisi."
                    }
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
