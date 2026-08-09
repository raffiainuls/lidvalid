import type { ReactNode } from "react";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  BarChart3,
  ChevronLeft,
  CircleAlert,
  Columns3,
  FileCode2,
  RotateCcw,
  ScrollText,
  TriangleAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { MissingTab } from "@/components/drilldown/missing-tab";
import { DiffsTab } from "@/components/drilldown/diffs-tab";
import { CopyKeysDialog } from "@/components/drilldown/copy-keys-dialog";
import { useRunTable, keysUrl } from "@/hooks/use-runs";
import { useRerunTable } from "@/hooks/use-configs";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const TERMINAL_TABLE_STATUSES = new Set(["pass", "fail", "error", "cancelled"]);

/** Count chip inside a tab label, so the tab reads as "how much is in here". */
function TabCount({ value }: { value: number }) {
  return (
    <span
      className={cn(
        "ml-1 rounded-full px-1.5 py-px text-[10px] font-semibold tabular-nums",
        value > 0 ? "bg-muted text-foreground" : "bg-transparent text-muted-foreground",
      )}
    >
      {value}
    </span>
  );
}

/** Label/value pair for the two summary cards -- keeps every value in the same
 *  mono column so source/target numbers line up for comparison. */
function MetricRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed py-1.5 last:border-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="truncate font-mono text-xs tabular-nums">{value}</dd>
    </div>
  );
}

function CodeBlock({ children }: { children: ReactNode }) {
  return (
    <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap">
      {children}
    </pre>
  );
}

export default function TableDrilldownPage() {
  const { runId: runIdParam, runTableId: runTableIdParam } = useParams();
  const runId = Number(runIdParam);
  const runTableId = Number(runTableIdParam);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = searchParams.get("tab") || "ringkasan";

  const { data: rt, isLoading } = useRunTable(runId, runTableId);
  const rerunMutation = useRerunTable(rt?.config_id ?? 0);

  const [missingPage, setMissingPage] = useState(1);
  const [diffsPage, setDiffsPage] = useState(1);
  const [selectedColumn, setSelectedColumn] = useState("");
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyUrl, setCopyUrl] = useState<string | null>(null);

  function setTab(next: string) {
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      p.set("tab", next);
      return p;
    });
  }

  function openCopyKeys(kind: string, column?: string) {
    setCopyUrl(keysUrl(runId, runTableId, kind, column));
    setCopyOpen(true);
  }

  async function handleRerun() {
    if (!rt) return;
    try {
      const result = await rerunMutation.mutateAsync(rt.source_table);
      toast.success(`Re-run dimulai (Run #${result.run_id})`);
      navigate(`/runs/${result.run_id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memulai re-run");
    }
  }

  if (isLoading || !rt) {
    return (
      <div className="grid gap-5">
        <Skeleton className="h-9 w-96" />
        <Skeleton className="h-10 w-full max-w-3xl rounded-lg" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      <PageHeader
        title={
          <span className="font-mono text-base sm:text-lg">
            {rt.source_table} <span className="text-muted-foreground">→</span> {rt.target_table}
          </span>
        }
        badge={
          <StatusBadge
            status={rt.status}
            label={`${rt.status.toUpperCase()} · tier ${rt.tier_reached ?? "—"}`}
          />
        }
        description={
          <span className="font-mono text-xs">
            rows: {rt.source_rows ?? "—"} / {rt.target_rows ?? "—"}
            {rt.rl_metrics &&
              ` · key: ${rt.rl_metrics.key_columns.join(", ")} · ${rt.rl_metrics.value_columns.length} kolom dibandingkan`}
          </span>
        }
        actions={
          <>
            {TERMINAL_TABLE_STATUSES.has(rt.status) && (
              <Button variant="outline" onClick={handleRerun} disabled={rerunMutation.isPending}>
                <RotateCcw className="size-4" /> Re-run tabel ini
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link to={`/configs/${rt.config_id}/status`}>
                <BarChart3 className="size-4" /> Status Tabel
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={`/runs/${runId}`}>
                <ChevronLeft className="size-4" /> Run #{runId}
              </Link>
            </Button>
          </>
        }
      />

      {/* Error banner promoted out of the Log tab: an ERROR table's cause was
          previously two clicks away, behind a tab whose only hint was a "⚠"
          glyph appended to its label. */}
      {rt.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-status-error-border bg-status-error-bg px-3 py-2.5 text-sm text-status-error"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="break-words">
            <strong className="font-semibold">Error:</strong> {rt.error}
          </span>
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        {/* Eight tabs do not fit one row on a laptop, let alone a phone. They
            wrap instead of scrolling sideways (no horizontal scroll on the
            page), which needs the list's fixed h-8 released and the triggers
            pinned to their own height rather than 100% of a now-two-row list. */}
        <TabsList className="h-auto! w-full flex-wrap justify-start gap-1 p-1 [&>button]:h-7 [&>button]:flex-none">
          <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
          <TabsTrigger value="agregat">
            Temuan Agregat <TabCount value={rt.agg_findings.length} />
          </TabsTrigger>
          <TabsTrigger value="tipekolom">
            Tipe Kolom <TabCount value={rt.type_mismatch_count ?? 0} />
          </TabsTrigger>
          <TabsTrigger value="periode">
            Periode <TabCount value={rt.period_count} />
          </TabsTrigger>
          <TabsTrigger value="missing">
            Missing Keys <TabCount value={rt.missing_count} />
          </TabsTrigger>
          <TabsTrigger value="diffs">
            Value Diffs <TabCount value={rt.total_diff_count} />
          </TabsTrigger>
          <TabsTrigger value="sql">SQL</TabsTrigger>
          <TabsTrigger value="log">
            Log
            {rt.status === "error" && (
              <TriangleAlert className="ml-1 size-3.5 text-status-error" aria-label="ada error" />
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="ringkasan" className="grid gap-4 pt-2">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="text-sm">Report 1 — Table</CardTitle>
              </CardHeader>
              <CardContent>
                <dl>
                  <MetricRow label="Source rows" value={rt.source_rows ?? "—"} />
                  <MetricRow label="Target rows" value={rt.target_rows ?? "—"} />
                  <MetricRow label="Row diff" value={rt.row_diff ?? "—"} />
                  <MetricRow label="Source cols" value={rt.source_cols ?? "—"} />
                  <MetricRow label="Target cols" value={rt.target_cols ?? "—"} />
                  <MetricRow label="Extra target cols" value={rt.extra_target_columns.join(", ") || "—"} />
                </dl>
              </CardContent>
            </Card>

            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="text-sm">Row-level (Tier 2)</CardTitle>
              </CardHeader>
              <CardContent>
                {rt.rl_metrics ? (
                  <dl>
                    <MetricRow label="Mode" value={rt.rl_metrics.mode ?? rt.mode} />
                    <MetricRow label="Missing in source" value={rt.rl_metrics.missing_in_source} />
                    <MetricRow label="Missing in target" value={rt.rl_metrics.missing_in_target} />
                    <MetricRow label="Differing values" value={rt.rl_metrics.differing_values} />
                    <MetricRow label="Chunks" value={rt.chunks_total} />
                  </dl>
                ) : (
                  <EmptyState
                    title="Row-level tidak dijalankan"
                    description="Tabel ini PASS di Tier 1, jadi pengecekan row-level yang lebih berat tidak perlu dijalankan."
                  />
                )}
              </CardContent>
            </Card>
          </div>

          {rt.investigate_query && (
            <Card className="shadow-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileCode2 className="size-4 text-primary" aria-hidden />
                  Query Investigasi (periode mismatch)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <CodeBlock>{rt.investigate_query}</CodeBlock>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="agregat" className="pt-2">
          <AggregateTable rows={rt.agg_findings} />
        </TabsContent>

        <TabsContent value="tipekolom" className="grid gap-3 pt-2">
          <p className="text-sm text-muted-foreground">
            Perbandingan tipe data mentah antar source &amp; target per kolom — dipakai untuk memutuskan
            apakah metrik statistik boleh dibandingkan sama sekali. Kolom dengan kategori BEDA otomatis
            dilewati dari perbandingan stat.
          </p>
          <Table containerClassName="rounded-lg border">
            <TableHeader>
              <TableRow>
                <TableHead>Kolom</TableHead>
                <TableHead>Tipe Source</TableHead>
                <TableHead>Tipe Target</TableHead>
                <TableHead>Kategori</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rt.column_type_details.length ? (
                rt.column_type_details.map((c) => (
                  <TableRow key={c.column}>
                    <TableCell className="font-mono text-xs font-medium">{c.column}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {c.source_type ?? "—"}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {c.target_type ?? "—"}
                    </TableCell>
                    <TableCell>
                      {c.category_match === null ? (
                        <span className="text-muted-foreground">—</span>
                      ) : c.category_match ? (
                        <StatusBadge status="pass" label="cocok" />
                      ) : (
                        <StatusBadge status="fail" label="beda kategori" />
                      )}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={4} className="p-0">
                    <EmptyState
                      icon={Columns3}
                      title="Belum ada data tipe kolom"
                      description="Tabel ini belum sempat membaca DDL kedua sisi."
                    />
                  </TableCell>
                </TableRow>
              )}
          </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="periode" className="grid gap-3 pt-2">
          <p className="text-sm text-muted-foreground">
            Hanya periode yang MISMATCH ditampilkan — baris "row count" kalau jumlah barisnya beda,
            dan/atau satu baris per kolom+metrik statistik yang nilainya beda.
          </p>
          <Table containerClassName="rounded-lg border">
            <TableHeader>
              <TableRow>
                <TableHead>Granularity</TableHead>
                <TableHead>Periode</TableHead>
                <TableHead>Jenis</TableHead>
                <TableHead>Kolom</TableHead>
                <TableHead className="text-right">Source</TableHead>
                <TableHead className="text-right">Target</TableHead>
                <TableHead className="text-right">Δ</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rt.period_findings.length ? (
                rt.period_findings.map((f, i) => (
                  <TableRow key={i}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {f.category === "period_monthly" ? "bulanan" : "tahunan"}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-medium">{f.period}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {f.metric === null && f.column_name === null ? "row count" : f.metric}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{f.column_name ?? "—"}</TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {f.source_value}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {f.target_value}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-status-fail">
                      {f.difference ?? "—"}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={7} className="p-0">
                    <EmptyState
                      title="Tidak ada periode yang mismatch"
                      description="Semua periode yang dibandingkan cocok antara source dan target."
                    />
                  </TableCell>
                </TableRow>
              )}
          </TableBody>
          </Table>
        </TabsContent>

        <TabsContent value="missing" className="pt-2">
          <MissingTab
            runId={runId}
            runTableId={runTableId}
            page={missingPage}
            onPageChange={setMissingPage}
            onCopyKeys={openCopyKeys}
          />
        </TabsContent>

        <TabsContent value="diffs" className="pt-2">
          <DiffsTab
            runId={runId}
            runTableId={runTableId}
            diffColumns={rt.diff_columns}
            diffColumnCounts={rt.diff_column_counts}
            totalDiffCount={rt.total_diff_count}
            selectedColumn={selectedColumn}
            onColumnChange={(col) => {
              setSelectedColumn(col);
              setDiffsPage(1);
            }}
            page={diffsPage}
            onPageChange={setDiffsPage}
            onCopyKeys={openCopyKeys}
          />
        </TabsContent>

        <TabsContent value="sql" className="grid gap-3 pt-2">
          {Object.keys(rt.queries).length ? (
            Object.entries(rt.queries).map(([label, sql]) => (
              <div key={label} className="grid gap-1.5">
                <p className="font-mono text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                  {label}
                </p>
                <CodeBlock>{sql}</CodeBlock>
              </div>
            ))
          ) : (
            <EmptyState
              icon={FileCode2}
              title="Tidak ada query tersimpan"
              description="Run ini tidak menyimpan SQL yang dieksekusi untuk tabel tersebut."
            />
          )}
        </TabsContent>

        <TabsContent value="log" className="grid gap-3 pt-2">
          {rt.event_log.length ? (
            <>
              <p className="text-sm text-muted-foreground">
                Jejak proses validasi tabel ini ({rt.event_log.length} event terakhir):
              </p>
              <div className="max-h-96 overflow-y-auto rounded-lg border bg-muted/40 p-3 font-mono text-xs">
                {rt.event_log.map((e, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex gap-2 py-0.5",
                      (e.kind === "traceback" || e.kind === "retry") && "text-status-error",
                    )}
                  >
                    <span className="shrink-0 tabular-nums opacity-70">[{e.ts}]</span>
                    <span className="shrink-0 opacity-70">[{e.kind}]</span>
                    <span className="break-all">{e.message}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <EmptyState
              icon={ScrollText}
              title="Tidak ada log tersimpan"
              description="Run ini jalan sebelum fitur log ditambahkan, atau tabel di-reap saat server restart."
            />
          )}
        </TabsContent>
      </Tabs>

      <CopyKeysDialog open={copyOpen} onOpenChange={setCopyOpen} url={copyUrl} />
    </div>
  );
}

function AggregateTable({
  rows,
}: {
  rows: {
    category: string;
    column_name: string | null;
    metric: string | null;
    source_value: string | null;
    target_value: string | null;
  }[];
}) {
  return (
    <Table containerClassName="rounded-lg border">
        <TableHeader>
          <TableRow>
            <TableHead>Kategori</TableHead>
            <TableHead>Kolom</TableHead>
            <TableHead>Metrik</TableHead>
            <TableHead className="text-right">Source</TableHead>
            <TableHead className="text-right">Target</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((f, i) => (
              <TableRow key={i}>
                <TableCell className="font-mono text-xs text-muted-foreground">{f.category}</TableCell>
                <TableCell className="font-mono text-xs font-medium">{f.column_name ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs">{f.metric ?? "—"}</TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {f.source_value}
                </TableCell>
                <TableCell className="text-right font-mono text-xs tabular-nums">
                  {f.target_value}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={5} className="p-0">
                <EmptyState
                  title="Tidak ada temuan agregat"
                  description="Semua metrik agregat cocok antara source dan target (PASS)."
                />
              </TableCell>
            </TableRow>
          )}
      </TableBody>
    </Table>
  );
}
