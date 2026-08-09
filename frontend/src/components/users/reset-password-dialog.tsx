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
import { useResetUserPassword } from "@/hooks/use-users";
import { ApiError } from "@/lib/api";
import type { UserAccount } from "@/lib/types";

const schema = z
  .object({
    new_password: z.string().min(8, "Minimal 8 karakter"),
    confirm_password: z.string().min(1, "Wajib diisi"),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirm_password"],
  });
type FormValues = z.infer<typeof schema>;

export function ResetPasswordDialog({
  open,
  onOpenChange,
  user,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: UserAccount | null;
}) {
  const resetMutation = useResetUserPassword();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(values: FormValues) {
    if (!user) return;
    try {
      await resetMutation.mutateAsync({ id: user.id, newPassword: values.new_password });
      toast.success(`Password ${user.username} diperbarui`);
      reset();
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal mengubah password");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Atur password baru untuk <strong>{user?.username}</strong> — tidak perlu tahu password
            lamanya.
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
          <div className="grid gap-1.5">
            <Label htmlFor="reset-new-password">Password Baru</Label>
            <Input
              id="reset-new-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.new_password}
              aria-describedby={errors.new_password ? "reset-new-password-error" : "reset-new-password-hint"}
              {...register("new_password")}
            />
            {errors.new_password ? (
              <FieldError id="reset-new-password-error" message={errors.new_password.message} />
            ) : (
              <p id="reset-new-password-hint" className="text-xs text-muted-foreground">
                Minimal 8 karakter.
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="reset-confirm-password">Konfirmasi Password</Label>
            <Input
              id="reset-confirm-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={!!errors.confirm_password}
              aria-describedby={errors.confirm_password ? "reset-confirm-password-error" : undefined}
              {...register("confirm_password")}
            />
            <FieldError id="reset-confirm-password-error" message={errors.confirm_password?.message} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={resetMutation.isPending}>
              {resetMutation.isPending ? "Menyimpan…" : "Reset Password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
