import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowRight, BarChart3, History, Play, Share2, TableProperties } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { TableMappingEditor } from "@/components/configs/table-mapping-editor";
import { ShareConfigDialog } from "@/components/configs/share-config-dialog";
import { useConfig, useRunConfig } from "@/hooks/use-configs";
import { MODE_OVERRIDE_OPTIONS } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { ApiError } from "@/lib/api";

const RUN_MODE_DEFAULT = "__default__";

const PERMISSION_LABEL = { view: "Lihat Saja", run: "Lihat & Jalankan", edit: "Edit Penuh" } as const;

export default function ConfigDetailPage() {
  const { id } = useParams();
  const configId = Number(id);
  const navigate = useNavigate();
  const { data: config, isLoading } = useConfig(configId);
  const runMutation = useRunConfig(configId);
  const [runMode, setRunMode] = useState(RUN_MODE_DEFAULT);
  const [shareOpen, setShareOpen] = useState(false);

  async function handleRunNow() {
    try {
      const result = await runMutation.mutateAsync(runMode === RUN_MODE_DEFAULT ? "" : runMode);
      toast.success(`Run #${result.run_id} dimulai`);
      navigate(`/runs/${result.run_id}`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menjalankan run");
    }
  }

  if (isLoading || !config) {
    return (
      <div className="grid gap-5">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-64 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  const canEdit = config.can_manage_shares || config.shared_permission === "edit";
  const canRun = canEdit || config.shared_permission === "run";

  return (
    <div className="grid gap-5">
      <PageHeader
        title={config.name}
        badge={
          !config.is_mine && config.shared_permission ? (
            <Badge variant="outline" className="font-normal">
              Dibagikan oleh {config.owner_username} · {PERMISSION_LABEL[config.shared_permission]}
            </Badge>
          ) : undefined
        }
        description={
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-xs">
            <span className="text-foreground">{config.source_connection.name}</span>
            <span className="text-muted-foreground">({config.source_connection.engine})</span>
            <ArrowRight className="size-3.5 shrink-0" aria-hidden />
            <span className="text-foreground">{config.target_connection.name}</span>
            <span className="text-muted-foreground">({config.target_connection.engine})</span>
            <span className="text-muted-foreground">· {config.tables.length} tabel</span>
          </span>
        }
        actions={
          <>
            {config.can_manage_shares && (
              <Button variant="outline" onClick={() => setShareOpen(true)}>
                <Share2 className="size-4" /> Bagikan
              </Button>
            )}
            <Button variant="outline" asChild>
              <Link to={`/configs/${config.id}/status`}>
                <BarChart3 className="size-4" /> Status Tabel
              </Link>
            </Button>
            {canRun && (
              <>
                <Select value={runMode} onValueChange={setRunMode}>
                  <SelectTrigger className="w-56 font-mono text-xs" aria-label="Mode validasi untuk run ini">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={RUN_MODE_DEFAULT}>(pakai default: {config.default_mode})</SelectItem>
                    {MODE_OVERRIDE_OPTIONS.map((m) => (
                      <SelectItem key={m.value} value={m.value}>
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={handleRunNow} disabled={runMutation.isPending}>
                  <Play className="size-4" />
                  {runMutation.isPending ? "Memulai…" : "Run Now"}
                </Button>
              </>
            )}
          </>
        }
      />

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TableProperties className="size-4 text-primary" aria-hidden />
            Pemetaan Tabel
          </CardTitle>
          <CardDescription>
            Tabel source dipasangkan ke tabel target, lengkap dengan key column yang dipakai
            membandingkan baris.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TableMappingEditor config={config} readOnly={!canEdit} />
        </CardContent>
      </Card>

      <Card className="shadow-card">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="size-4 text-primary" aria-hidden />
            Riwayat Run
          </CardTitle>
          <CardDescription>Setiap kali config ini dijalankan, hasilnya tercatat di sini.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Run</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead>Mulai</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Hasil</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {config.runs.length ? (
                config.runs.map((r) => (
                  <ClickableTableRow
                    key={r.id}
                    aria-label={`Buka run ${r.id}`}
                    onActivate={() => navigate(`/runs/${r.id}`)}
                  >
                    <TableCell className="font-mono text-xs font-medium text-primary">#{r.id}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{r.mode}</TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {formatDateTime(r.started_at)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
                    </TableCell>
                    <TableCell className="text-xs tabular-nums text-muted-foreground">
                      {r.summary && Object.keys(r.summary).length
                        ? `${r.summary.pass ?? 0} pass / ${r.summary.fail ?? 0} fail / ${r.summary.error ?? 0} error`
                        : "—"}
                    </TableCell>
                  </ClickableTableRow>
                ))
              ) : (
                <TableRow className="hover:bg-transparent">
                  <TableCell colSpan={5} className="p-0">
                    <EmptyState
                      icon={Play}
                      title="Belum pernah dijalankan"
                      description={
                        canRun
                          ? "Jalankan config ini lewat tombol Run Now di atas untuk membuat run pertama."
                          : "Config ini belum punya riwayat run."
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {config.can_manage_shares && (
        <ShareConfigDialog
          open={shareOpen}
          onOpenChange={setShareOpen}
          configId={config.id}
          configName={config.name}
        />
      )}
    </div>
  );
}
