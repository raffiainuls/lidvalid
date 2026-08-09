import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CircleAlert, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLayout } from "@/components/layout/auth-layout";
import { useMe, useInvalidateMe } from "@/hooks/use-me";
import { api, ApiError } from "@/lib/api";
import type { User } from "@/lib/types";

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const invalidateMe = useInvalidateMe();
  const { data: me, isLoading: meLoading } = useMe();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const nextPath = searchParams.get("next") || "/dashboard";

  const loginMutation = useMutation({
    mutationFn: () => api.post<User>("/login", { username, password }),
    onSuccess: () => {
      invalidateMe();
      navigate(nextPath, { replace: true });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Gagal masuk. Coba lagi.");
    },
  });

  if (!meLoading && me) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <AuthLayout
      icon={LogIn}
      title="Masuk ke LidValid"
      description="Gunakan akun yang sudah didaftarkan."
      footer={
        <>
          Belum punya akun?{" "}
          <Link to="/register" className="font-medium text-primary underline-offset-4 hover:underline">
            Daftar
          </Link>
        </>
      }
    >
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          setError(null);
          loginMutation.mutate();
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="username">Username</Label>
          <Input
            id="username"
            type="text"
            autoComplete="username"
            autoFocus
            required
            className="h-10"
            aria-invalid={!!error}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            className="h-10"
            aria-invalid={!!error}
            aria-describedby={error ? "login-error" : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          // role="alert" so the failure is announced -- a red box alone never
          // reaches a screen reader, and this is the one message on the page
          // that decides whether the user can get in.
          <p
            id="login-error"
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/25 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="mt-1 w-full" disabled={loginMutation.isPending}>
          {loginMutation.isPending ? "Memeriksa…" : "Masuk"}
        </Button>
      </form>
    </AuthLayout>
  );
}
