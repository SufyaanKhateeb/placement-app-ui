import { Bell, BriefcaseBusiness, ClipboardList, FileText, House, Inbox, KeyRound, RefreshCw, Shield, type LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { cn } from "@/lib/utils";
import { myApplicationsPath, studentJobsPath } from "@/routes/jobs/api";
import { notificationsPath, useUnreadNotifications } from "@/routes/notifications/api";
import { studentSyncPath } from "@/routes/student-sync/student-sync";
import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";
import { ModeToggle } from "./mode-toggle";
import ProfileButton from "./profile-button";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";

export default function Header() {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    const { pathname } = useLocation();
    const hasSignInPanel = /^\/(?:admin\/)?login\/?$/.test(pathname);
    const signingIn = useAuthStore(store => store.isAuthenticated);
    const unread = useUnreadNotifications();
    const workspaceLinks: { to: string; label: string; end?: boolean; icon: LucideIcon }[] = [
        { to: "/", label: "Home", end: true, icon: House },
    ];
    if (user?.permissions.includes(permissions.browseForms)) workspaceLinks.push({ to: "/forms", label: "Forms", icon: FileText });
    if (user?.permissions.includes(permissions.manageForms)) workspaceLinks.push({ to: "/admin/forms", label: "Manage forms", icon: ClipboardList });
    if (user?.role === "user") workspaceLinks.push(
        { to: studentJobsPath, label: "Jobs", icon: BriefcaseBusiness },
        { to: myApplicationsPath, label: "My Applications", icon: ClipboardList },
    );
    if (user?.role === "admin" && [permissions.publishJobs, permissions.viewApplicants].some(key => user.permissions.includes(key))) {
        workspaceLinks.push({ to: "/admin/jobs", label: "Manage jobs", icon: BriefcaseBusiness });
    }
    if (user?.permissions.includes(permissions.reviewSubmissions)) workspaceLinks.push({ to: "/admin/submissions", label: "Submissions", icon: Inbox });
    if (user?.permissions.includes(permissions.manageRoles)) workspaceLinks.push({ to: "/admin/access", label: "Roles and access", icon: KeyRound });
    if (user?.role === "admin" && user.permissions.includes(permissions.syncStudents)) {
        workspaceLinks.push({ to: studentSyncPath, label: "Student data sync", icon: RefreshCw });
    }
    if (user?.role === "admin") workspaceLinks.push({ to: "/admin", label: "Admin account", end: true, icon: Shield });
    const guestLinks = !isPending && !signingIn && !user ? [
        { to: "/login", label: "Sign in" },
        { to: "/register", label: "Create account" },
        { to: "/admin/login", label: "Admin sign-in" },
    ] : [];

    return (
        <>
            <header className="workspace-topbar sticky top-0 z-40 border-b bg-background">
                <div className="mx-auto flex min-h-14 w-full max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-10">
                    <div className="flex min-w-0 items-center gap-2">
                        <MobileNav links={user ? workspaceLinks.slice(1) : guestLinks} />
                        <MainNav compact={Boolean(user)} />
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                        {!hasSignInPanel && guestLinks.length > 0 && (
                            <Button size="sm" variant="ghost" asChild className="hidden md:inline-flex">
                                <NavLink to="/login">Sign in</NavLink>
                            </Button>
                        )}
                        {user && <NotificationsLink unread={unread} mobile />}
                        <ModeToggle />
                        <ProfileButton />
                    </div>
                </div>
            </header>
            {user && (
                <aside className="workspace-rail hidden min-h-0 flex-col gap-5 md:flex">
                    <div className="flex min-h-10 items-center px-2"><MainNav /></div>
                    <nav aria-label="Main navigation" className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
                        <NotificationsLink unread={unread} />
                        {workspaceLinks.map(({ to, label, end, icon: Icon }) => (
                            <Button key={to} size="sm" variant="ghost" asChild className="workspace-nav-link justify-start gap-2">
                                <NavLink to={to} end={end}>
                                    <Icon data-icon="inline-start" aria-hidden="true" />
                                    {label}
                                </NavLink>
                            </Button>
                        ))}
                    </nav>
                    <div className="flex items-center justify-between gap-2 border-t pt-2">
                        <ProfileButton />
                        <ModeToggle />
                    </div>
                </aside>
            )}
        </>
    );
}

function NotificationsLink({ unread, mobile = false }: { unread: number; mobile?: boolean }) {
    const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
    return (
        <Button variant="ghost" size={mobile ? "icon" : "sm"} asChild
            className={mobile
                ? "w-auto min-w-10 gap-1.5 px-2 aria-[current=page]:bg-accent aria-[current=page]:text-accent-foreground"
                : "workspace-nav-link justify-start gap-2"}>
            <NavLink to={notificationsPath} aria-label={label}>
                <Bell data-icon="inline-start" aria-hidden="true" />
                {!mobile && "Notifications"}
                {unread > 0 && (
                    <Badge aria-hidden="true"
                        className={cn("h-5 min-w-5 shrink-0 justify-center px-1 tabular-nums", !mobile && "ml-auto")}>
                        {unread > 99 ? "99+" : unread}
                    </Badge>
                )}
            </NavLink>
        </Button>
    );
}
