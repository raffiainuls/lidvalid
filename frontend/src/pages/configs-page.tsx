import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, FolderKanban, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ConfigFormDialog } from "@/components/configs/config-form-dialog";
import { useConfigs } from "@/hooks/use-configs";

const PERMISSION_LABEL = { view: "Lihat Saja", run: "Lihat & Jalankan", edit: "Edit Penuh" } as const;

export default function ConfigsPage() {
  const { data: configs, isLoading } = useConfigs();
  const [formOpen, setFormOpen] = useState(false);
  const navigate = useNavigate();

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Validation Configs"
        description="Pemetaan tabel source → target yang bisa dijalankan sebagai satu run validasi."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <Plus className="size-4" /> Buat Config
          </Button>
        }
      />

      <Card className="shadow-card">
        <CardContent>
          {isLoading ? (
            <div className="grid gap-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-10 rounded-lg" />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Source → Target</TableHead>
                  <TableHead className="text-right">Tabel</TableHead>
                  <TableHead>Mode Default</TableHead>
                  <TableHead>Run Terakhir</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {configs && configs.length ? (
                  configs.map((cfg) => (
                    <ClickableTableRow
                      key={cfg.id}
                      aria-label={`Buka config ${cfg.name}`}
                      onActivate={() => navigate(`/configs/${cfg.id}`)}
                      className="group/row"
                    >
                      <TableCell className="font-medium">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {cfg.name}
                          {!cfg.is_mine && cfg.shared_permission && (
                            <Badge variant="outline" className="text-[10px] font-normal">
                              Dibagikan oleh {cfg.owner_username} · {PERMISSION_LABEL[cfg.shared_permission]}
                            </Badge>
                          )}
                          {cfg.is_mine && cfg.share_count > 0 && (
                            <Badge variant="secondary" className="text-[10px] font-normal">
                              Dibagikan ke {cfg.share_count} orang
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {cfg.source_connection_name}{" "}
                        <span className="text-muted-foreground">→</span> {cfg.target_connection_name}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{cfg.table_count}</TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {cfg.default_mode}
                      </TableCell>
                      <TableCell>
                        {cfg.last_run ? (
                          <span className="inline-flex items-center gap-1.5">
                            <StatusBadge status={cfg.last_run.status} />
                            <span className="font-mono text-xs text-muted-foreground">
                              #{cfg.last_run.id}
                            </span>
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Belum pernah</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {/* Decorative: the whole row is already the link target
                            (and its own tab stop), so this must not become a
                            second stop announcing the same destination. */}
                        <span
                          aria-hidden
                          className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors group-hover/row:text-primary"
                        >
                          Buka <ArrowRight className="size-3.5" />
                        </span>
                      </TableCell>
                    </ClickableTableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="p-0">
                      <EmptyState
                        icon={FolderKanban}
                        title="Belum ada config"
                        description="Config menghubungkan koneksi source dan target, lalu memetakan tabel mana yang dibandingkan."
                        action={
                          <Button size="sm" onClick={() => setFormOpen(true)}>
                            <Plus className="size-4" /> Buat Config Pertama
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfigFormDialog open={formOpen} onOpenChange={setFormOpen} />
    </div>
  );
}
