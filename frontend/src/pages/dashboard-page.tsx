import { Link, useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, AlertTriangle, CheckCircle2, History, Loader, TableProperties } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ClickableTableRow,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { PageHeader } from "@/components/ui/page-header";
import { useDashboard } from "@/hooks/use-dashboard";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TrendPoint } from "@/lib/types";

const DOMINANT_COLOR: Record<TrendPoint["dominant"], string> = {
  pass: "var(--status-pass)",
  fail: "var(--status-fail)",
  error: "var(--status-error)",
};

const DOMINANT_LABEL: Record<TrendPoint["dominant"], string> = {
  pass: "Mayoritas PASS",
  fail: "Ada FAIL",
  error: "Ada ERROR",
};

function CountPill({ tone, count }: { tone: "pass" | "fail" | "error"; count: number }) {
  return (
    <span
      title={`${count} ${tone}`}
      className={cn(
        "inline-flex min-w-6 items-center justify-center rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ring-1 ring-inset",
        tone === "pass" && "bg-status-pass-bg text-status-pass ring-status-pass-border",
        tone === "fail" && "bg-status-fail-bg text-status-fail ring-status-fail-border",
        tone === "error" && "bg-status-error-bg text-status-error ring-status-error-border",
      )}
    >
      {count}
    </span>
  );
}

// Recharts renders into SVG, so it can't inherit the app's Tailwind classes --
// the theme has to be handed to it as inline style, resolved from the same CSS
// variables so the chart follows light/dark like everything else.
const TOOLTIP_STYLE = {
  backgroundColor: "var(--popover)",
  color: "var(--popover-foreground)",
  border: "1px solid var(--border)",
  borderRadius: "var(--radius-md)",
  boxShadow: "var(--shadow-overlay)",
  fontSize: "12px",
  padding: "6px 10px",
} as const;

function ChartLegend() {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {(Object.keys(DOMINANT_COLOR) as TrendPoint["dominant"][]).map((key) => (
        <span key={key} className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <span
            aria-hidden
            className="size-2.5 rounded-[3px]"
            style={{ backgroundColor: DOMINANT_COLOR[key] }}
          />
          {DOMINANT_LABEL[key]}
        </span>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const navigate = useNavigate();

  if (isLoading || !data) {
    return (
      <div className="grid gap-5">
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  const { last_run, summary, pass_rate, running_runs, trend, problem_tables, recent_runs } = data;
  const maxBad = Math.max(...problem_tables.map((p) => p.bad_count), 1);
  const problemCount = (summary.fail ?? 0) + (summary.error ?? 0);

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Dashboard"
        description="Ringkasan run terakhir, tren pass rate, dan tabel yang paling sering bermasalah."
      />

      <div className="grid gap-4 stagger-children sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Run terakhir"
          icon={History}
          value={last_run ? <StatusBadge status={last_run.status} /> : "—"}
          sub={last_run ? `${last_run.config_name} · ${formatDateTime(last_run.finished_at)}` : "Belum ada run"}
          to={last_run ? `/runs/${last_run.id}` : undefined}
        />
        <StatCard
          label="Pass rate (run terakhir)"
          icon={CheckCircle2}
          tone={last_run ? "pass" : "default"}
          value={pass_rate}
          sub={`${summary.pass ?? 0} pass / ${summary.tables_total ?? 0} tabel`}
        />
        <StatCard
          label="Tabel bermasalah"
          icon={AlertTriangle}
          tone={problemCount > 0 ? "fail" : "default"}
          value={problemCount}
          sub={`${summary.fail ?? 0} fail · ${summary.error ?? 0} error`}
          to={last_run ? `/runs/${last_run.id}` : undefined}
        />
        <StatCard
          label="Sedang berjalan"
          icon={running_runs.length ? Loader : Activity}
          tone={running_runs.length ? "running" : "default"}
          value={running_runs.length}
          sub={running_runs.length ? `Lihat run #${running_runs[0].id}` : "Tidak ada"}
          to={running_runs.length ? `/runs/${running_runs[0].id}` : undefined}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Tren Pass Rate</CardTitle>
            <CardDescription>
              Persentase tabel PASS per run, dari yang terlama ke run terakhir.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {trend.length ? (
              <>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                    <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="id"
                      tickFormatter={(id) => `#${id}`}
                      fontSize={11}
                      stroke="var(--muted-foreground)"
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tickFormatter={(v) => `${v}%`}
                      fontSize={11}
                      stroke="var(--muted-foreground)"
                      tickLine={false}
                      axisLine={false}
                      width={44}
                    />
                    <Tooltip
                      cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(value) => [`${value}%`, "Pass rate"]}
                      labelFormatter={(id) => `Run #${id}`}
                    />
                    <Bar dataKey="rate" radius={[4, 4, 0, 0]} maxBarSize={40}>
                      {trend.map((t) => (
                        <Cell key={t.id} fill={DOMINANT_COLOR[t.dominant]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
                <ChartLegend />
              </>
            ) : (
              <EmptyState
                icon={Activity}
                title="Tren belum bisa ditampilkan"
                description="Belum cukup run selesai untuk menggambar tren. Jalankan validasi beberapa kali dulu."
              />
            )}
          </CardContent>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle>Tabel Paling Bermasalah</CardTitle>
            <CardDescription>
              Pemetaan tabel yang paling sering berakhir FAIL atau ERROR lintas run.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {problem_tables.length ? (
              <div className="grid gap-3">
                {problem_tables.map((p) => (
                  <div key={`${p.source_table}-${p.target_table}`} className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span
                        className="truncate font-mono text-xs"
                        title={`${p.source_table} → ${p.target_table}`}
                      >
                        {p.source_table} <span className="text-muted-foreground">→</span> {p.target_table}
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                        {p.bad_count}× fail/error
                      </span>
                    </div>
                    <div
                      className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label={`${p.source_table}: ${p.bad_count} kali fail atau error`}
                    >
                      <div
                        className="h-full rounded-full bg-status-fail transition-[width] duration-500 ease-out"
                        style={{ width: `${Math.max((p.bad_count / maxBad) * 100, 4)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CheckCircle2}
                title="Tidak ada tabel bermasalah"
                description="Belum ada tabel yang berakhir FAIL/ERROR — atau belum ada run sama sekali."
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle>Run Terbaru</CardTitle>
          <CardDescription>Klik baris mana pun untuk lihat detail &amp; drilldown per tabel.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Run</TableHead>
                <TableHead>Config</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Mulai</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Hasil</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent_runs.length ? (
                recent_runs.map((r) => (
                  <ClickableTableRow
                    key={r.id}
                    aria-label={`Buka run ${r.id} — ${r.config_name}`}
                    onActivate={() => navigate(`/runs/${r.id}`)}
                  >
                    <TableCell className="font-mono text-xs font-medium text-primary">
                      #{r.id}
                    </TableCell>
                    <TableCell className="font-medium">{r.config_name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.mode}</TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {formatDateTime(r.started_at)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell>
                      {r.summary && Object.keys(r.summary).length ? (
                        <div className="flex gap-1">
                          <CountPill tone="pass" count={r.summary.pass ?? 0} />
                          <CountPill tone="fail" count={r.summary.fail ?? 0} />
                          <CountPill tone="error" count={r.summary.error ?? 0} />
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </ClickableTableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={6} className="p-0">
                    <EmptyState
                      icon={TableProperties}
                      title="Belum ada run"
                      description={
                        <>
                          Buat sebuah config lalu jalankan lewat tombol <strong>Run Now</strong> untuk
                          melihat hasilnya di sini.
                        </>
                      }
                      action={
                        <Link
                          to="/configs"
                          className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                        >
                          Buka halaman Configs
                        </Link>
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
