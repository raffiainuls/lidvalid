import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateConnection, useEngines, useUpdateConnection } from "@/hooks/use-connections";
import { ApiError } from "@/lib/api";
import type { Connection, Engine } from "@/lib/types";

const schema = z.object({
  name: z.string().min(1, "Nama wajib diisi"),
  engine: z.string().min(1, "Pilih engine"),
  host: z.string(),
  port: z.number().int().min(0),
  database: z.string(),
  username: z.string(),
  password: z.string(),
});

type FormValues = z.infer<typeof schema>;

const EMPTY_VALUES: FormValues = {
  name: "",
  engine: "mysql",
  host: "",
  port: 0,
  database: "",
  username: "",
  password: "",
};

export function ConnectionFormDialog({
  open,
  onOpenChange,
  connection,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connection?: Connection | null;
}) {
  const isEdit = !!connection;
  const { data: engineData } = useEngines();
  const createMutation = useCreateConnection();
  const updateMutation = useUpdateConnection();
  const pending = createMutation.isPending || updateMutation.isPending;

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_VALUES,
  });

  useEffect(() => {
    if (open) {
      reset(
        connection
          ? {
              name: connection.name,
              engine: connection.engine,
              host: connection.host,
              port: connection.port,
              database: connection.database,
              username: connection.username,
              password: "",
            }
          : EMPTY_VALUES,
      );
    }
  }, [open, connection, reset]);

  const engine = watch("engine");

  async function onSubmit(values: FormValues) {
    try {
      if (isEdit && connection) {
        await updateMutation.mutateAsync({ id: connection.id, body: values });
        toast.success("Koneksi diperbarui");
      } else {
        await createMutation.mutateAsync(values);
        toast.success("Koneksi dibuat");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal menyimpan koneksi");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Koneksi" : "Tambah Koneksi"}</DialogTitle>
          <DialogDescription>
            {isEdit ? "Perbarui detail koneksi ini." : "Buat koneksi database baru."}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="grid gap-1.5">
            <Label htmlFor="conn-name">Nama</Label>
            <Input
              id="conn-name"
              placeholder="mis. MySQL Staging"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? "conn-name-error" : undefined}
              {...register("name")}
            />
            <FieldError id="conn-name-error" message={errors.name?.message} />
          </div>

          <div className="grid gap-1.5">
            {/* The label was a bare <Label> with nothing to point at, so the
                select had no accessible name at all. */}
            <Label htmlFor="conn-engine">Engine</Label>
            <Select value={engine} onValueChange={(v) => setValue("engine", v as Engine)}>
              <SelectTrigger id="conn-engine">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(engineData?.engines ?? []).map((e) => (
                  <SelectItem key={e} value={e}>
                    {e}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="conn-host">Host</Label>
            <Input
              id="conn-host"
              placeholder="10.x.x.x atau clickhouse-host.example.com"
              aria-describedby="conn-host-hint"
              {...register("host")}
            />
            {/* Engine-specific caveats moved out of the label and into helper
                text -- a label should name the field, not carry a footnote. */}
            <p id="conn-host-hint" className="text-xs text-muted-foreground">
              Diabaikan untuk engine sqlite.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="conn-port">Port</Label>
              <Input
                id="conn-port"
                type="number"
                placeholder="3306 / 8123"
                {...register("port", { valueAsNumber: true })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="conn-username">Username</Label>
              <Input id="conn-username" autoComplete="off" {...register("username")} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="conn-database">Database</Label>
            <Input
              id="conn-database"
              placeholder="staging_db atau /path/ke/demo.sqlite"
              aria-describedby="conn-database-hint"
              {...register("database")}
            />
            <p id="conn-database-hint" className="text-xs text-muted-foreground">
              Untuk sqlite: path ke file .sqlite.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="conn-password">Password</Label>
            <Input
              id="conn-password"
              type="password"
              autoComplete="new-password"
              aria-describedby={isEdit ? "conn-password-hint" : undefined}
              {...register("password")}
            />
            {isEdit && (
              <p id="conn-password-hint" className="text-xs text-muted-foreground">
                Kosongkan bila tidak ingin mengubah password.
              </p>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Menyimpan…" : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
