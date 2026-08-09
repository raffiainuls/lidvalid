import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Copy, Eye, Plus, Search, TableProperties, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useConfigTableColumnsBulk,
  useCopyFromConfig,
  useSaveConfigTables,
  useSuggestMappings,
  useTableColumns,
} from "@/hooks/use-configs";
import { MODE_OVERRIDE_OPTIONS } from "@/lib/constants";
import { ApiError } from "@/lib/api";
import type { ConfigDetail, ConfigTableRowInput } from "@/lib/types";

const NONE = "__none__";
const DEFAULT_MODE = "__default__";

interface EditableRow {
  clientId: string;
  source_table: string;
  target_table: string;
  key_columns: string[];
  chunk_column: string;
  date_column: string;
  exclude_columns: string[];
  mode_override: string;
  enabled: boolean;
  match_rule?: string;
  key_source?: string;
}

function fromSaved(t: ConfigDetail["tables"][number]): EditableRow {
  return {
    clientId: `saved-${t.id}`,
    source_table: t.source_table,
    target_table: t.target_table,
    key_columns: t.key_columns.length ? t.key_columns : ["id"],
    chunk_column: t.chunk_column ?? "",
    date_column: t.date_column ?? "",
    exclude_columns: t.exclude_columns,
    mode_override: t.mode_override ?? "",
    enabled: t.enabled,
  };
}

let seq = 0;
function blankRow(): EditableRow {
  seq += 1;
  return {
    clientId: `new-${seq}`,
    source_table: "",
    target_table: "",
    key_columns: ["id"],
    chunk_column: "",
    date_column: "",
    exclude_columns: [],
    mode_override: "",
    enabled: true,
  };
}

export function TableMappingEditor({ config, readOnly = false }: { config: ConfigDetail; readOnly?: boolean }) {
  const [rows, setRows] = useState<EditableRow[]>(() => config.tables.map(fromSaved));
  const [tableColumns, setTableColumns] = useState<Record<string, string[]>>({});
  const [prefix, setPrefix] = useState("");
  const [copyFromId, setCopyFromId] = useState<string>("");

  // Loads independently of the page itself (see useConfigTableColumnsBulk) --
  // dropdowns just render as plain text inputs (existing fallback for any
  // table with no known columns) until this resolves.
  const { data: bulkColumnsData } = useConfigTableColumnsBulk(config.id);
  useEffect(() => {
    if (bulkColumnsData?.table_columns) {
      setTableColumns((prev) => ({ ...bulkColumnsData.table_columns, ...prev }));
    }
  }, [bulkColumnsData]);

  const saveMutation = useSaveConfigTables(config.id);
  const suggestMutation = useSuggestMappings(config.id);
  const copyFromMutation = useCopyFromConfig(config.id);
  const tableColumnsMutation = useTableColumns();

  function updateRow(clientId: string, patch: Partial<EditableRow>) {
    setRows((prev) => prev.map((r) => (r.clientId === clientId ? { ...r, ...patch } : r)));
  }
  function removeRow(clientId: string) {
    setRows((prev) => prev.filter((r) => r.clientId !== clientId));
  }

  async function handleSuggest() {
    try {
      const result = await suggestMutation.mutateAsync(prefix);
      if (!result.suggestions.length) {
        toast.info("Tidak ada saran mapping baru (semua tabel sudah dipetakan atau tidak ada yang cocok)");
        return;
      }
      const existing = new Set(rows.map((r) => r.source_table));
      const newRows = result.suggestions
        .filter((s) => !existing.has(s.source_table))
        .map((s) => {
          seq += 1;
          return {
            clientId: `sugg-${seq}`,
            source_table: s.source_table,
            target_table: s.target_table,
            key_columns: s.key_columns.length ? s.key_columns : ["id"],
            chunk_column: s.chunk_column || "",
            date_column: s.date_column || "",
            exclude_columns: s.exclude_columns,
            mode_override: s.mode_override || "",
            enabled: true,
            match_rule: s.match_rule,
            key_source: s.key_source,
          };
        });
      setRows((prev) => [...prev, ...newRows]);
      setTableColumns((prev) => ({ ...prev, ...result.table_columns }));
      toast.success(`${newRows.length} saran mapping ditambahkan — tinjau lalu simpan`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengambil saran mapping");
    }
  }

  async function handleCopyFrom() {
    if (!copyFromId) return;
    try {
      const result = await copyFromMutation.mutateAsync(Number(copyFromId));
      const existing = new Set(rows.map((r) => r.source_table));
      const newRows = result.suggestions
        .filter((s) => !existing.has(s.source_table))
        .map((s) => {
          seq += 1;
          return {
            clientId: `copy-${seq}`,
            source_table: s.source_table,
            target_table: s.target_table,
            key_columns: s.key_columns.length ? s.key_columns : ["id"],
            chunk_column: s.chunk_column || "",
            date_column: s.date_column || "",
            exclude_columns: s.exclude_columns,
            mode_override: s.mode_override || "",
            enabled: true,
            match_rule: s.match_rule,
            key_source: s.key_source,
          };
        });
      setRows((prev) => [...prev, ...newRows]);
      setTableColumns((prev) => ({ ...prev, ...result.table_columns }));
      toast.success(`${newRows.length} baris disalin — tinjau lalu simpan`);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyalin pemetaan");
    }
  }

  async function handleLoadColumns(row: EditableRow) {
    const tableName = row.source_table.trim();
    if (!tableName) {
      toast.error("Isi nama source table dulu");
      return;
    }
    try {
      const data = await tableColumnsMutation.mutateAsync({ configId: config.id, table: tableName, side: "source" });
      if (!data.columns.length) {
        toast.error(`Kolom tidak ditemukan untuk "${tableName}"${data.error ? `: ${data.error}` : ""}`);
        return;
      }
      setTableColumns((prev) => ({ ...prev, [tableName]: data.columns }));
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memuat kolom");
    }
  }

  async function handleSave() {
    const payload: ConfigTableRowInput[] = rows
      .filter((r) => r.source_table.trim() && r.target_table.trim())
      .map((r) => ({
        source_table: r.source_table.trim(),
        target_table: r.target_table.trim(),
        key_columns: r.key_columns.length ? r.key_columns : ["id"],
        chunk_column: r.chunk_column || null,
        date_column: r.date_column || null,
        exclude_columns: r.exclude_columns,
        mode_override: r.mode_override || null,
        enabled: r.enabled,
      }));
    try {
      const result = await saveMutation.mutateAsync(payload);
      setRows(result.tables.map(fromSaved));
      setTableColumns(result.table_columns);
      toast.success("Pemetaan tabel disimpan");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan pemetaan tabel");
    }
  }

  return (
    <div className="grid gap-3">
      {readOnly && (
        <p className="flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
          <Eye className="size-3.5 shrink-0" aria-hidden />
          Anda cuma punya akses lihat ke config ini — pemetaan tabel tidak bisa diubah.
        </p>
      )}

      {/* The two bulk-fill shortcuts used to be loose rows of controls with
          their explanation trailing off to the right as a bare <span>. Grouping
          each into a labelled panel makes it obvious they are optional helpers,
          not required fields of the table below. */}
      {!readOnly && (
        <div className="grid gap-3 rounded-lg border bg-muted/30 p-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="suggest-prefix" className="text-xs">
              Auto-suggest dari koneksi
            </Label>
            <div className="flex gap-2">
              <Input
                id="suggest-prefix"
                placeholder="prefix target, mis. raw_"
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                className="h-8 flex-1"
              />
              <Button size="sm" variant="outline" onClick={handleSuggest} disabled={suggestMutation.isPending}>
                <Search className="size-3.5" /> Suggest
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Key columns (termasuk composite) otomatis diisi dari PRIMARY KEY (MySQL) / sorting key
              (ClickHouse).
            </p>
          </div>

          {config.configs_for_copy.length > 0 && (
            <div className="grid gap-1.5">
              <Label htmlFor="copy-from-config" className="text-xs">
                Salin pemetaan dari config lain
              </Label>
              <div className="flex gap-2">
                <Select value={copyFromId} onValueChange={setCopyFromId}>
                  <SelectTrigger id="copy-from-config" className="h-8 flex-1">
                    <SelectValue placeholder="Pilih config sumber" />
                  </SelectTrigger>
                  <SelectContent>
                    {config.configs_for_copy.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name} ({c.table_count} tabel)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyFrom}
                  disabled={copyFromMutation.isPending || !copyFromId}
                >
                  <Copy className="size-3.5" /> Salin
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Tabel yang sudah ada dilewati, sisanya masuk sebagai baris baru untuk direview.
              </p>
            </div>
          )}
        </div>
      )}

      <fieldset disabled={readOnly} className="contents">
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[1100px] border-collapse text-sm">
          <thead>
            <tr className="border-b bg-muted/60 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <th className="sticky left-0 z-10 min-w-40 bg-muted/60 px-3 py-2 font-medium">Source table</th>
              <th className="sticky left-40 z-10 min-w-40 bg-muted/60 px-3 py-2 font-medium">Target table</th>
              <th className="min-w-36 px-3 py-2 font-medium">Key columns</th>
              <th className="min-w-32 px-3 py-2 font-medium">Chunk col</th>
              <th className="min-w-32 px-3 py-2 font-medium">Date col</th>
              <th className="min-w-32 px-3 py-2 font-medium">Exclude</th>
              <th className="min-w-32 px-3 py-2 font-medium">Mode override</th>
              <th className="px-3 py-2 text-center font-medium">Aktif</th>
              <th className="px-3 py-2">
                <span className="sr-only">Hapus baris</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const cols = tableColumns[row.source_table];
              const known = !!cols?.length;
              return (
                <tr key={row.clientId} className="border-b align-top transition-colors last:border-0 hover:bg-muted/40">
                  {/* bg-card, not bg-background: this table sits inside a Card,
                      so the frozen columns have to match the card surface or
                      they show as a grey stripe over white while scrolling. */}
                  <td className="sticky left-0 z-10 bg-card px-3 py-2">
                    <Input
                      value={row.source_table}
                      aria-label="Source table"
                      onChange={(e) => updateRow(row.clientId, { source_table: e.target.value })}
                      className="h-8"
                    />
                    {row.match_rule && <p className="mt-1 text-[10px] text-muted-foreground">{row.match_rule}</p>}
                    {!known && row.clientId.startsWith("new-") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-1 h-6 px-1.5 text-[11px]"
                        onClick={() => handleLoadColumns(row)}
                        disabled={tableColumnsMutation.isPending}
                        title="Muat daftar kolom dari source connection"
                      >
                        <Search className="size-3" /> Muat kolom
                      </Button>
                    )}
                  </td>
                  <td className="sticky left-40 z-10 bg-card px-3 py-2">
                    <Input
                      value={row.target_table}
                      aria-label="Target table"
                      onChange={(e) => updateRow(row.clientId, { target_table: e.target.value })}
                      className="h-8"
                    />
                  </td>
                  <td className="px-3 py-2">
                    {known ? (
                      <select
                        multiple
                        size={3}
                        className="w-full rounded-lg border border-input bg-transparent px-2 py-1 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                        aria-label="Key columns"
                        value={row.key_columns}
                        onChange={(e) =>
                          updateRow(row.clientId, {
                            key_columns: Array.from(e.target.selectedOptions, (o) => o.value),
                          })
                        }
                      >
                        {cols!.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className="h-8"
                        aria-label="Key columns (pisahkan dengan koma)"
                        value={row.key_columns.join(",")}
                        onChange={(e) =>
                          updateRow(row.clientId, {
                            key_columns: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                          })
                        }
                      />
                    )}
                    {row.key_source && (
                      <p
                        className={`mt-1 rounded px-1.5 py-0.5 text-[10px] ${
                          row.key_source.includes("TIDAK terdeteksi")
                            ? "bg-status-fail-bg text-status-fail"
                            : "bg-status-pass-bg text-status-pass"
                        }`}
                      >
                        {row.key_source}
                      </p>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {known ? (
                      <Select
                        value={row.chunk_column || NONE}
                        onValueChange={(v) => updateRow(row.clientId, { chunk_column: v === NONE ? "" : v })}
                      >
                        <SelectTrigger className="h-8 text-xs" aria-label="Chunk column">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>(pakai key pertama)</SelectItem>
                          {cols!.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className="h-8"
                        aria-label="Chunk column"
                        value={row.chunk_column}
                        onChange={(e) => updateRow(row.clientId, { chunk_column: e.target.value })}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {known ? (
                      <Select
                        value={row.date_column || NONE}
                        onValueChange={(v) => updateRow(row.clientId, { date_column: v === NONE ? "" : v })}
                      >
                        <SelectTrigger className="h-8 text-xs" aria-label="Date column">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={NONE}>(kosongkan)</SelectItem>
                          {cols!.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        className="h-8"
                        aria-label="Date column"
                        value={row.date_column}
                        onChange={(e) => updateRow(row.clientId, { date_column: e.target.value })}
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {known ? (
                      <select
                        multiple
                        size={3}
                        className="w-full rounded-lg border border-input bg-transparent px-2 py-1 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                        aria-label="Kolom yang dikecualikan"
                        value={row.exclude_columns}
                        onChange={(e) =>
                          updateRow(row.clientId, {
                            exclude_columns: Array.from(e.target.selectedOptions, (o) => o.value),
                          })
                        }
                      >
                        {cols!.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        className="h-8"
                        aria-label="Kolom yang dikecualikan (pisahkan dengan koma)"
                        value={row.exclude_columns.join(",")}
                        onChange={(e) =>
                          updateRow(row.clientId, {
                            exclude_columns: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                          })
                        }
                      />
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={row.mode_override || DEFAULT_MODE}
                      onValueChange={(v) => updateRow(row.clientId, { mode_override: v === DEFAULT_MODE ? "" : v })}
                    >
                      <SelectTrigger className="h-8 text-xs" aria-label="Mode override">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={DEFAULT_MODE}>(default config)</SelectItem>
                        {MODE_OVERRIDE_OPTIONS.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2 text-center">
                    <Checkbox
                      aria-label={`Aktifkan ${row.source_table || "baris ini"}`}
                      checked={row.enabled}
                      onCheckedChange={(v) => updateRow(row.clientId, { enabled: v === true })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      aria-label={`Hapus baris ${row.source_table || "kosong"}`}
                      onClick={() => removeRow(row.clientId)}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td colSpan={9}>
                  <EmptyState
                    icon={TableProperties}
                    title="Belum ada pemetaan tabel"
                    description={
                      readOnly
                        ? "Pemilik config belum memetakan tabel apa pun."
                        : "Pakai auto-suggest di atas untuk mengisi otomatis dari koneksi, atau tambah baris manual."
                    }
                  />
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="outline" onClick={() => setRows((prev) => [...prev, blankRow()])}>
          <Plus className="size-4" /> Tambah baris
        </Button>
        <Button onClick={handleSave} disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Menyimpan…" : "Simpan Pemetaan Tabel"}
        </Button>
      </div>
      </fieldset>
    </div>
  );
}
