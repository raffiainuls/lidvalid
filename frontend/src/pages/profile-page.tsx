import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { KeyRound, UserRound } from "lucide-react";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { FieldError } from "@/components/ui/field-error";
import { PageHeader } from "@/components/ui/page-header";
import { useMe } from "@/hooks/use-me";
import { useChangePassword, useUpdateProfile } from "@/hooks/use-profile";
import { ApiError } from "@/lib/api";

const profileSchema = z.object({
  display_name: z.string(),
  username: z.string().min(1, "Username wajib diisi"),
});
type ProfileValues = z.infer<typeof profileSchema>;

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Wajib diisi"),
    new_password: z.string().min(8, "Minimal 8 karakter"),
    confirm_password: z.string().min(1, "Wajib diisi"),
  })
  .refine((v) => v.new_password === v.confirm_password, {
    message: "Konfirmasi password baru tidak cocok",
    path: ["confirm_password"],
  });
type PasswordValues = z.infer<typeof passwordSchema>;

function AccountInfoCard() {
  const { data: user, isLoading } = useMe();
  const updateMutation = useUpdateProfile();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), defaultValues: { display_name: "", username: "" } });

  useEffect(() => {
    if (user) reset({ display_name: user.display_name, username: user.username });
  }, [user, reset]);

  async function onSubmit(values: ProfileValues) {
    try {
      await updateMutation.mutateAsync(values);
      toast.success("Profil diperbarui");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memperbarui profil");
    }
  }

  if (isLoading || !user) {
    return (
      <Card className="shadow-card">
        <CardContent>
          <Skeleton className="h-40 rounded-lg" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="shadow-card">
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserRound className="size-4 text-primary" aria-hidden />
            Informasi Akun
          </CardTitle>
          <CardDescription>Nama tampilan dan username untuk akun ini.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="display_name">Nama Tampilan</Label>
            <Input id="display_name" className="h-9" {...register("display_name")} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="text"
              className="h-9"
              aria-invalid={!!errors.username}
              aria-describedby={errors.username ? "username-error" : undefined}
              {...register("username")}
            />
            <FieldError id="username-error" message={errors.username?.message} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="profile-role">Role</Label>
            <Input id="profile-role" value={user.role} disabled className="h-9 capitalize" readOnly />
            <p className="text-xs text-muted-foreground">
              Role hanya bisa diubah oleh admin.
            </p>
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Menyimpan…" : "Simpan"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function ChangePasswordCard() {
  const changePasswordMutation = useChangePassword();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  async function onSubmit(values: PasswordValues) {
    try {
      await changePasswordMutation.mutateAsync(values);
      toast.success("Password diperbarui");
      reset();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Gagal memperbarui password");
    }
  }

  return (
    <Card className="shadow-card">
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="size-4 text-primary" aria-hidden />
            Ubah Password
          </CardTitle>
          <CardDescription>Minimal 8 karakter.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="current_password">Password Saat Ini</Label>
            <Input
              id="current_password"
              type="password"
              autoComplete="current-password"
              className="h-9"
              aria-invalid={!!errors.current_password}
              aria-describedby={errors.current_password ? "current-password-error" : undefined}
              {...register("current_password")}
            />
            <FieldError id="current-password-error" message={errors.current_password?.message} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="new_password">Password Baru</Label>
            <Input
              id="new_password"
              type="password"
              autoComplete="new-password"
              className="h-9"
              aria-invalid={!!errors.new_password}
              aria-describedby={errors.new_password ? "new-password-error" : "new-password-hint"}
              {...register("new_password")}
            />
            {errors.new_password ? (
              <FieldError id="new-password-error" message={errors.new_password.message} />
            ) : (
              <p id="new-password-hint" className="text-xs text-muted-foreground">
                Minimal 8 karakter.
              </p>
            )}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="confirm_password">Konfirmasi Password Baru</Label>
            <Input
              id="confirm_password"
              type="password"
              autoComplete="new-password"
              className="h-9"
              aria-invalid={!!errors.confirm_password}
              aria-describedby={errors.confirm_password ? "confirm-password-error" : undefined}
              {...register("confirm_password")}
            />
            <FieldError id="confirm-password-error" message={errors.confirm_password?.message} />
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={changePasswordMutation.isPending}>
            {changePasswordMutation.isPending ? "Menyimpan…" : "Ubah Password"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  return (
    <div className="grid max-w-2xl gap-5">
      <PageHeader title="Profil" description="Pengaturan akun Anda sendiri." />
      <AccountInfoCard />
      <ChangePasswordCard />
    </div>
  );
}
