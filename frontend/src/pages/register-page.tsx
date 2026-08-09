import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CircleAlert, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FieldError } from "@/components/ui/field-error";
import { AuthLayout } from "@/components/layout/auth-layout";
import { useMe, useInvalidateMe } from "@/hooks/use-me";
import { api, ApiError } from "@/lib/api";
import type { RegisterInput, User } from "@/lib/types";

const schema = z
  .object({
    display_name: z.string(),
    username: z.string().min(1, "Username wajib diisi"),
    password: z.string().min(8, "Minimal 8 karakter"),
    confirm_password: z.string().min(1, "Wajib diisi"),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirm_password"],
  });
type FormValues = z.infer<typeof schema>;

export default function RegisterPage() {
  const navigate = useNavigate();
  const invalidateMe = useInvalidateMe();
  const { data: me, isLoading: meLoading } = useMe();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const registerMutation = useMutation({
    mutationFn: (body: RegisterInput) => api.post<User>("/register", body),
    onSuccess: () => {
      invalidateMe();
      navigate("/dashboard", { replace: true });
    },
  });

  if (!meLoading && me) {
    return <Navigate to="/dashboard" replace />;
  }

  function onSubmit(values: FormValues) {
    registerMutation.mutate({
      username: values.username,
      password: values.password,
      display_name: values.display_name,
    });
  }

  return (
    <AuthLayout
      icon={UserPlus}
      title="Buat Akun LidValid"
      description="Akun baru langsung aktif — tapi mulai dari kosong, dan hanya bisa mengelola Connection/Config/Run milik sendiri."
      footer={
        <>
          Sudah punya akun?{" "}
          <Link to="/login" className="font-medium text-primary underline-offset-4 hover:underline">
            Masuk
          </Link>
        </>
      }
    >
      <form className="grid gap-4" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid gap-1.5">
          <Label htmlFor="display_name">Nama Tampilan</Label>
          <Input id="display_name" autoComplete="name" className="h-10" {...register("display_name")} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            autoComplete="username"
            className="h-10"
            aria-invalid={!!errors.username}
            aria-describedby={errors.username ? "register-username-error" : undefined}
            {...register("username")}
          />
          <FieldError id="register-username-error" message={errors.username?.message} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-10"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "register-password-error" : "register-password-hint"}
            {...register("password")}
          />
          {errors.password ? (
            <FieldError id="register-password-error" message={errors.password.message} />
          ) : (
            // The 8-character rule shown up front, not only after a failed
            // submit -- a requirement the user can't see is a requirement they
            // will trip over.
            <p id="register-password-hint" className="text-xs text-muted-foreground">
              Minimal 8 karakter.
            </p>
          )}
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="confirm_password">Konfirmasi Password</Label>
          <Input
            id="confirm_password"
            type="password"
            autoComplete="new-password"
            className="h-10"
            aria-invalid={!!errors.confirm_password}
            aria-describedby={errors.confirm_password ? "register-confirm-error" : undefined}
            {...register("confirm_password")}
          />
          <FieldError id="register-confirm-error" message={errors.confirm_password?.message} />
        </div>
        {registerMutation.isError && (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {registerMutation.error instanceof ApiError
              ? registerMutation.error.message
              : "Gagal membuat akun. Coba lagi."}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={registerMutation.isPending}>
          {registerMutation.isPending ? "Membuat akun…" : "Buat Akun"}
        </Button>
      </form>
    </AuthLayout>
  );
}
