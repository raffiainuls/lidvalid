import { useState } from "react";
import { toast } from "sonner";
import { Pencil, Plug, PlugZap, Plus, Trash2 } from "lucide-react";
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { ConnectionFormDialog } from "@/components/connections/connection-form-dialog";
import { useConnections, useDeleteConnection, useTestConnection } from "@/hooks/use-connections";
import { ApiError } from "@/lib/api";
import type { Connection } from "@/lib/types";

const CONN_STATUS_LABEL: Record<Connection["status"], string> = {
  ok: "OK",
  failed: "Gagal",
  unknown: "Belum diuji",
};

export default function ConnectionsPage() {
  const { data: connections, isLoading } = useConnections();
  const testMutation = useTestConnection();
  const deleteMutation = useDeleteConnection();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Connection | null>(null);
  const [deleting, setDeleting] = useState<Connection | null>(null);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(conn: Connection) {
    setEditing(conn);
    setFormOpen(true);
  }

  async function handleTest(conn: Connection) {
    try {
      const result = await testMutation.mutateAsync(conn.id);
      if (result.ok) {
        toast.success(`Test OK (${result.latency_ms}ms)`);
      } else {
        toast.error(`Test gagal: ${result.error}`);
      }
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menguji koneksi");
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    try {
      await deleteMutation.mutateAsync(deleting.id);
      toast.success("Koneksi dihapus");
      setDeleting(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menghapus koneksi");
    }
  }

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Connections"
        description="Kredensial database source dan target. Semua kredensial disimpan terenkripsi."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" /> Tambah Koneksi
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
                  <TableHead>Engine</TableHead>
                  <TableHead>Host</TableHead>
                  <TableHead>Database</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {connections && connections.length ? (
                  connections.map((conn) => (
                    <TableRow key={conn.id}>
                      <TableCell className="font-medium">{conn.name}</TableCell>
                      <TableCell>
                        <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                          {conn.engine}
                        </span>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {conn.host}
                        {conn.port ? `:${conn.port}` : ""}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{conn.database}</TableCell>
                      <TableCell>
                        <StatusBadge
                          status={conn.status === "ok" ? "pass" : conn.status === "failed" ? "error" : "pending"}
                          label={CONN_STATUS_LABEL[conn.status]}
                        />
                        {conn.last_test_message && (
                          <p
                            className="mt-1 max-w-52 truncate text-xs text-muted-foreground"
                            title={conn.last_test_message}
                          >
                            {conn.last_test_message}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTest(conn)}
                            disabled={testMutation.isPending}
                          >
                            <PlugZap className="size-3.5" /> Test
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => openEdit(conn)}>
                            <Pencil className="size-3.5" /> Edit
                          </Button>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                size="icon-sm"
                                variant="destructive"
                                aria-label={`Hapus koneksi ${conn.name}`}
                                onClick={() => setDeleting(conn)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>Hapus koneksi</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="p-0">
                      <EmptyState
                        icon={Plug}
                        title="Belum ada koneksi"
                        description="Tambahkan minimal dua koneksi — satu sebagai source, satu sebagai target — sebelum membuat config."
                        action={
                          <Button size="sm" onClick={openCreate}>
                            <Plus className="size-4" /> Tambah Koneksi Pertama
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

      <ConnectionFormDialog open={formOpen} onOpenChange={setFormOpen} connection={editing} />

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus koneksi {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini tidak bisa dibatalkan. Koneksi yang masih dipakai oleh sebuah config tidak
              akan bisa dihapus.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleteMutation.isPending}>
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
