import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Download,
  Pause,
  RotateCcw,
  ScrollText,
  TableProperties,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ClickableTableRow,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/status-badge";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { useCancelRun, useResumeRun, useRun } from "@/hooks/use-runs";
import { formatDateTime } from "@/lib/format";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const TERMINAL = new Set(["completed", "failed", "cancelled"]);
const ACTIVE = new Set(["running", "queued"]);

const RESUME_SCOPES = [
  { value: "non_pass", label: "Semua non-PASS (fail + error + cancelled)" },
  { value: "fail", label: "Hanya FAIL" },
  { value: "error", label: "Hanya ERROR" },
  { value: "all", label: "Semua tabel" },
];

// The per-table grid is unavoidably abbreviated -- nine columns of numbers have
// to fit without horizontal scroll on a laptop. The abbreviation is the label;
// the tooltip is what it means, so nobody has to guess what "Agg ≠" counted.
const COLUMN_HELP: { key: string; label: string; help: string; align?: "right" }[] = [
  { key: "tier", label: "Tier", help: "Tier validasi terakhir yang dicapai tabel ini (1 = agregat, 2 = row-level)." },
  { key: "rows", label: "Rows src/tgt", help: "Jumlah baris di source dan di target.", align: "right" },
  { key: "rowdiff", label: "Δ row", help: "Selisih jumlah baris source − target.", align: "right" },
  { key: "agg", label: "Agg ≠", help: "Berapa metrik agregat yang nilainya tidak cocok.", align: "right" },
  { key: "miss", label: "Miss", help: "Baris yang ada di satu sisi tapi hilang di sisi lain.", align: "right" },
  { key: "diff", label: "Diff", help: "Baris yang key-nya cocok tapi ada kolom bernilai beda.", align: "right" },
];

const EVENT_TONE: Record<string, string> = {
  error: "text-status-error",
  traceback: "text-status-error",
  retry: "text-status-fail",
  warning: "text-status-fail",
};

export default function RunDetailPage() {
  const { id } = useParams();
  const runId = Number(id);
  const navigate = useNavigate();
  const { data: run, isLoading } = useRun(runId);
  const cancelMutation = useCancelRun(runId);
  const resumeMutation = useResumeRun(runId);
  const [scope, setScope] = useState("non_pass");

  async function handleCancel() {
    try {
      await cancelMutation.mutateAsync();
      toast.success("Run dibatalkan");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal membatalkan run");
    }
  }

  async function handleResume() {
    try {
      const result = await resumeMutation.mutateAsync(scope);
      toast.success(`Re-run dimulai (Run #${result.run_id})`);
      navigate(`/runs/${result.run_id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memulai re-run");
    }
  }

  if (isLoading || !run) {
    return (
      <div className="grid gap-5">
        <Skeleton className="h-9 w-80" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const counts = run.tables.reduce(
    (acc, t) => {
      acc.total += 1;
      if (t.status === "pass") acc.pass += 1;
      if (t.status === "fail") acc.fail += 1;
      if (t.status === "error") acc.error += 1;
      return acc;
    },
    { total: 0, pass: 0, fail: 0, error: 0 },
  );

  return (
    <div className="grid gap-5">
      <PageHeader
        title={`Run #${run.id} — ${run.config_name}`}
        badge={<StatusBadge status={run.status} />}
        description={
          <span className="font-mono text-xs">
            {run.mode} · trigger: {run.trigger_type} · mulai {formatDateTime(run.started_at)}
            {run.finished_at && ` · selesai ${formatDateTime(run.finished_at)}`}
          </span>
        }
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to={`/configs/${run.config_id}/status`}>
                <BarChart3 className="size-4" /> Status Tabel
              </Link>
            </Button>
            {ACTIVE.has(run.status) && (
              <Button variant="destructive" onClick={handleCancel} disabled={cancelMutation.isPending}>
                <Pause className="size-4" /> Cancel
              </Button>
            )}
            {TERMINAL.has(run.status) && (
              <>
                <Select value={scope} onValueChange={setScope}>
                  <SelectTrigger className="w-72" aria-label="Cakupan tabel yang di-re-run">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RESUME_SCOPES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button variant="outline" onClick={handleResume} disabled={resumeMutation.isPending}>
                  <RotateCcw className="size-4" /> Re-run
                </Button>
                <Button variant="outline" asChild>
                  <a href={`/api/runs/${run.id}/export.xlsx`}>
                    <Download className="size-4" /> Export Excel
                  </a>
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="grid gap-4 stagger-children sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tabel total" value={counts.total} icon={TableProperties} />
        <StatCard label="Pass" value={counts.pass} tone="pass" icon={CheckCircle2} />
        <StatCard label="Fail" value={counts.fail} tone="fail" icon={AlertTriangle} />
        <StatCard label="Error" value={counts.error} tone="error" icon={X} />
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Hasil per Tabel</CardTitle>
          <CardDescription>
            Klik baris mana pun untuk drilldown sampai baris &amp; kolom yang berbeda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table containerClassName="sticky-head max-h-[36rem] overflow-auto rounded-lg border">
            <TableHeader>
              <TableRow>
                <TableHead>Tabel</TableHead>
                <TableHead>Status</TableHead>
                {COLUMN_HELP.map((c) => (
                  <TableHead key={c.key} className={cn(c.align === "right" && "text-right")}>
                    <Tooltip>
                      <TooltipTrigger className="cursor-help underline decoration-dotted underline-offset-4">
                        {c.label}
                      </TooltipTrigger>
                      <TooltipContent className="max-w-56">{c.help}</TooltipContent>
                    </Tooltip>
                  </TableHead>
                ))}
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {run.tables.length ? (
                run.tables.map((t) => (
                  <ClickableTableRow
                    key={t.id}
                    className="group/row"
                    aria-label={`Drilldown ${t.source_table} ke ${t.target_table}`}
                    onActivate={() => navigate(`/runs/${run.id}/tables/${t.id}`)}
                  >
                    <TableCell className="font-mono text-xs">
                      {t.source_table} <span className="text-muted-foreground">→</span> {t.target_table}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={t.status} />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {t.tier_reached ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.source_rows ?? "—"} / {t.target_rows ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.row_diff ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.agg_stat_mismatch ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.missing_count ?? "—"}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {t.differing_values ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {/* The row itself is the link and the tab stop; this only
                          signals where the click goes. */}
                      <span
                        aria-hidden
                        className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover/row:text-primary"
                      >
                        Detail <ChevronRight className="size-3.5" />
                      </span>
                    </TableCell>
                  </ClickableTableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={9} className="p-0">
                    <EmptyState
                      icon={TableProperties}
                      title="Belum ada tabel di run ini"
                      description="Run baru saja dibuat dan belum sempat memproses tabel apa pun."
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScrollText className="size-4 text-primary" aria-hidden />
            Event Log
          </CardTitle>
          <CardDescription>Jejak proses run ini, kejadian terbaru di atas.</CardDescription>
        </CardHeader>
        <CardContent>
          {run.events.length ? (
            <div className="max-h-72 overflow-y-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs">
              {[...run.events].reverse().map((e, i) => (
                <div key={i} className={cn("flex gap-2 py-0.5", EVENT_TONE[e.kind])}>
                  <span className="shrink-0 opacity-70">[{e.kind}]</span>
                  <span className="break-all">{e.message}</span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={ScrollText} title="Belum ada event" description="Run ini belum mencatat kejadian apa pun." />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
