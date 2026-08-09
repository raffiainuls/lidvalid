import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, FolderKanban, Plug, UserRound, Users, LogOut, ShieldCheck } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useMe } from "@/hooks/use-me";
import { api } from "@/lib/api";
import { toast } from "sonner";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/configs", label: "Configs", icon: FolderKanban },
  { to: "/connections", label: "Connections", icon: Plug },
];

// Routes that live under a nav item but don't share its URL prefix -- so the
// sidebar still highlights "Configs" while you're reading a run that came from
// one, instead of showing nothing active.
const NAV_ALIASES: Record<string, string[]> = {
  "/configs": ["/runs"],
};

function isNavActive(pathname: string, to: string) {
  if (pathname.startsWith(to)) return true;
  return (NAV_ALIASES[to] ?? []).some((prefix) => pathname.startsWith(prefix));
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "?"
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const location = useLocation();
  const { data: user } = useMe();

  async function handleLogout() {
    try {
      await api.post("/logout");
    } catch {
      // best-effort -- clearing local state still logs the UI out below
    }
    // A hard redirect, not client-side navigate(). Clearing the cached user
    // and navigating within the SPA both notify/rerender ProtectedRoute for
    // the page we're leaving WHILE it's still mounted -- it reacts by
    // scheduling its OWN redirect to /login?next=..., racing the one here
    // (stray query param at best, a flash of the now-401ing page at worst).
    // A full page load sidesteps the race entirely: nothing is left mounted
    // to react to anything, and React Query's whole cache is gone with it.
    window.location.assign("/login");
  }

  return (
    <TooltipProvider>
      <SidebarProvider>
        {/* First tab stop on every page: keyboard users would otherwise have to
            tab through the whole sidebar to reach the table they came for. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-overlay"
        >
          Lewati ke konten
        </a>

        <Sidebar collapsible="icon">
          <SidebarHeader>
            <Link
              to="/dashboard"
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-sidebar-accent"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-card">
                <ShieldCheck className="size-4" />
              </span>
              <span className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm leading-tight font-semibold">LidValid</span>
                <span className="truncate font-mono text-[10px] leading-tight tracking-wide text-muted-foreground uppercase">
                  Data Validation
                </span>
              </span>
            </Link>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Validasi</SidebarGroupLabel>
              <SidebarMenu>
                {NAV_ITEMS.map((item) => (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      asChild
                      isActive={isNavActive(location.pathname, item.to)}
                      tooltip={item.label}
                    >
                      <Link to={item.to}>
                        <item.icon />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>

            <SidebarGroup>
              <SidebarGroupLabel>Akun</SidebarGroupLabel>
              <SidebarMenu>
                {user?.role === "admin" && (
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      asChild
                      isActive={location.pathname.startsWith("/users")}
                      tooltip="Users"
                    >
                      <Link to="/users">
                        <Users />
                        <span>Users</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )}
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={location.pathname.startsWith("/profile")}
                    tooltip="Profil"
                  >
                    <Link to="/profile">
                      <UserRound />
                      <span>Profil</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            <Separator className="mb-1" />
            <div className="flex items-center gap-2 rounded-lg px-2 py-1.5">
              <Avatar className="size-7 shrink-0">
                <AvatarFallback className="bg-secondary text-[11px] font-semibold text-secondary-foreground">
                  {initials(user?.display_name || user?.username || "")}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-sm leading-none font-medium">
                  {user?.display_name || user?.username}
                </p>
                <p className="mt-1 truncate font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
                  {user?.role}
                </p>
              </div>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0 hover:bg-destructive/10 hover:text-destructive group-data-[collapsible=icon]:hidden"
                    aria-label="Keluar dari akun"
                    onClick={() => {
                      toast.promise(handleLogout(), {
                        loading: "Keluar…",
                        success: "Berhasil keluar",
                        error: "Gagal keluar",
                      });
                    }}
                  >
                    <LogOut className="size-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="top">Keluar</TooltipContent>
              </Tooltip>
            </div>
          </SidebarFooter>
        </Sidebar>

        <SidebarInset>
          {/* Sticky so the sidebar toggle and theme control stay reachable on the
              long drilldown pages, translucent so content scrolling under it
              still reads as one surface. */}
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-background/70">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
            <Separator orientation="vertical" className="h-4" />
            <Link
              to="/dashboard"
              className="flex items-center gap-1.5 text-sm font-medium md:hidden"
            >
              <ShieldCheck className="size-4 text-primary" />
              LidValid
            </Link>
            <div className="flex-1" />
            <ThemeToggle />
          </header>
          <main id="main-content" className="flex-1 overflow-auto p-4 md:p-6">
            <div className="mx-auto w-full max-w-[100rem]">{children}</div>
          </main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
