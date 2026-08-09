import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, CircleDashed, RotateCcw, Settings, TableProperties, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useConfigStatus, useRerunTable } from "@/hooks/use-configs";
import { formatDateTime } from "@/lib/format";
import { ApiError } from "@/lib/api";

export default function ConfigStatusPage() {
  const { id } = useParams();
  const configId = Number(id);
  const { data, isLoading } = useConfigStatus(configId);
  const rerunMutation = useRerunTable(configId);

  async function handleRerun(sourceTable: string) {
    try {
      const result = await rerunMutation.mutateAsync(sourceTable);
      toast.success(`Re-run ${sourceTable} dimulai (Run #${result.run_id})`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memulai re-run");
    }
  }

  if (isLoading || !data) {
    return (
      <div className="grid gap-5">
        <Skeleton className="h-9 w-72" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const { rows, counts } = data;
  const other = rows.length - (counts.pass ?? 0) - (counts.fail ?? 0) - (counts.error ?? 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Status Tabel — ${data.config.name}`}
        description={`Status TERKINI setiap tabel lintas semua run (bukan cuma run terakhir). Riwayat menampilkan maks. ${data.history_limit} run terakhir per tabel, terbaru di kiri.`}
        actions={
          <Button variant="outline" asChild>
            <Link to={`/configs/${configId}`}>
              <Settings className="size-4" /> Config
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 stagger-children sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pass" value={counts.pass ?? 0} tone="pass" icon={CheckCircle2} />
        <StatCard label="Fail" value={counts.fail ?? 0} tone="fail" icon={AlertTriangle} />
        <StatCard label="Error" value={counts.error ?? 0} tone="error" icon={X} />
        <StatCard label="Lainnya / belum pernah run" value={other} icon={CircleDashed} />
      </div>

      <Card className="shadow-card">
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tabel</TableHead>
                <TableHead>Status Terkini</TableHead>
                <TableHead>Run</TableHead>
                <TableHead>Selesai</TableHead>
                <TableHead>Riwayat (baru → lama)</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((row) => (
                  <TableRow key={row.source_table}>
                    <TableCell className="font-mono text-xs">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>
                          {row.source_table} <span className="text-muted-foreground">→</span>{" "}
                          {row.target_table}
                        </span>
                        {row.removed && <StatusBadge status="skipped" label="dihapus dari config" />}
                        {!row.removed && !row.enabled && (
                          <StatusBadge status="skipped" label="nonaktif" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {row.latest ? (
                        <Link
                          to={`/runs/${row.latest.run_id}/tables/${row.latest.id}`}
                          className="inline-block rounded-full transition-opacity hover:opacity-80"
                          aria-label={`Lihat drilldown ${row.source_table} (${row.latest.status})`}
                        >
                          <StatusBadge status={row.latest.status} />
                        </Link>
                      ) : (
                        <span className="text-xs text-muted-foreground">Belum pernah run</span>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {row.latest ? (
                        <Link
                          to={`/runs/${row.latest.run_id}`}
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          #{row.latest.run_id}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {row.latest ? formatDateTime(row.latest.finished_at) : "—"}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        {row.history.length ? (
                          row.history.slice(0, 10).map((h) => (
                            <Tooltip key={h.id}>
                              <TooltipTrigger asChild>
                                <Link
                                  to={`/runs/${h.run_id}/tables/${h.id}`}
                                  className="inline-block rounded-full transition-transform hover:scale-110"
                                  aria-label={`Run #${h.run_id} — ${h.status.toUpperCase()}`}
                                >
                                  <StatusBadge status={h.status} label={h.status.slice(0, 4)} size="sm" />
                                </Link>
                              </TooltipTrigger>
                              <TooltipContent>
                                Run #{h.run_id} — {h.status.toUpperCase()}
                              </TooltipContent>
                            </Tooltip>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                        {row.history.length > 10 && (
                          <span className="text-xs tabular-nums text-muted-foreground">
                            +{row.history.length - 10}
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      {!row.removed && row.enabled && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRerun(row.source_table)}
                          disabled={rerunMutation.isPending}
                        >
                          <RotateCcw className="size-3.5" /> Re-run
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      icon={TableProperties}
                      title="Config ini belum punya tabel"
                      description="Tambahkan pemetaan tabel di halaman config sebelum menjalankan validasi."
                      action={
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/configs/${configId}`}>
                            <Settings className="size-4" /> Buka Config
                          </Link>
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
