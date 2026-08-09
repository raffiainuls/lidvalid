import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Database, GitCompare, Layers, ShieldCheck } from "lucide-react";

const HIGHLIGHTS = [
  {
    icon: Layers,
    title: "Tiered Validation",
    desc: "Cek agregat murah dulu untuk semua tabel, lalu eskalasi row-level hanya untuk yang FAIL.",
  },
  {
    icon: Database,
    title: "7 Engine",
    desc: "MySQL, PostgreSQL, Oracle, ClickHouse, Athena, MaxCompute, SQLite — perilaku yang sama.",
  },
  {
    icon: GitCompare,
    title: "Drilldown Per Baris",
    desc: "Sampai ke baris & kolom persis yang berbeda, siap disalin ke query investigasi.",
  },
];

/**
 * Shared frame for /login and /register. Both pages used to be a lone card
 * floating on a flat background; the brand panel gives the form a side to sit
 * against and repeats what the product does, which is the one thing a visitor
 * arriving straight at /login has no other way to learn.
 *
 * The panel is decorative-supporting content, so it is dropped entirely below
 * `lg` rather than stacked — on a phone it would push the form itself below
 * the fold.
 */
export function AuthLayout({
  icon: Icon = ShieldCheck,
  title,
  description,
  children,
  footer,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden className="pointer-events-none absolute inset-0 opacity-30">
          <div className="absolute -top-24 -left-16 size-96 rounded-full bg-white/20 blur-3xl" />
          <div className="absolute right-[-10%] bottom-[-10%] size-96 rounded-full bg-black/20 blur-3xl" />
        </div>

        <Link to="/" className="relative flex items-center gap-2 text-lg font-semibold">
          <span className="flex size-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            <ShieldCheck className="size-5" />
          </span>
          LidValid
        </Link>

        <div className="relative max-w-md">
          <h2 className="text-3xl leading-tight font-semibold text-balance">
            Validasi data, tuntas sampai baris terakhir.
          </h2>
          <p className="mt-3 text-sm text-primary-foreground/80">
            Bandingkan source dan target lintas engine — dari ringkasan agregat sampai ke baris &amp;
            kolom persis yang berbeda.
          </p>

          <ul className="mt-8 grid gap-5">
            {HIGHLIGHTS.map((h) => (
              <li key={h.title} className="flex gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/15">
                  <h.icon className="size-4" aria-hidden />
                </span>
                <div>
                  <p className="text-sm font-medium">{h.title}</p>
                  <p className="mt-0.5 text-xs text-primary-foreground/75">{h.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-mono text-xs text-primary-foreground/60">
          Alat validasi data internal
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col justify-center gap-6 px-6 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-sm">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Kembali ke beranda
          </Link>

          <div className="mb-6">
            <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Icon className="size-5" />
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-1.5 text-sm text-balance text-muted-foreground">{description}</p>
          </div>

          {children}

          {footer && <div className="mt-6 text-center text-sm text-muted-foreground">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
