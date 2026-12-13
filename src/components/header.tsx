import { useState } from "react";
import { PanelLeftClose, PanelLeftOpen, Users, Bell, BriefcaseBusiness, ClipboardList, FileText, House, Inbox, KeyRound, RefreshCw, Shield, type LucideIcon } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { cn } from "@/lib/utils";
import { audiencesPath, manageJobsPath, myApplicationsPath, studentJobsPath } from "@/routes/jobs/api";
import { notificationsPath, useUnreadNotifications } from "@/routes/notifications/api";
import { studentSyncPath } from "@/routes/student-sync/student-sync";
import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";
import { ModeToggle } from "./mode-toggle";
import ProfileButton from "./profile-button";
import { Badge } from "./ui/badge";
import { SheetClose } from "./ui/sheet";
import { Button } from "./ui/button";

type Destination = { to: string; label: string; end?: boolean; icon: LucideIcon; unread?: number };

export default function Header() {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    const { pathname } = useLocation();
    const hasSignInPanel = /^\/(?:admin\/)?login\/?$/.test(pathname);
    const signingIn = useAuthStore(store => store.isAuthenticated);
    const unread = useUnreadNotifications();
    const [collapsed, setCollapsed] = useState(false);
    const workspace: Destination[] = [
        { to: "/", label: "Home", end: true, icon: House },
        { to: notificationsPath, label: "Notifications", icon: Bell, unread },
    ];
    const management: Destination[] = [];
    const settings: Destination[] = [];
    const can = (key: string) => user?.permissions.includes(key);
    if (can(permissions.browseForms)) workspace.push({ to: "/forms", label: "Forms", icon: FileText });
    if (user?.role === "user") workspace.push(
        { to: studentJobsPath, label: "Jobs", icon: BriefcaseBusiness },
        { to: myApplicationsPath, label: "My Applications", icon: ClipboardList },
    );
    if (user?.role === "admin" && (can(permissions.publishJobs) || can(permissions.viewApplicants))) {
        management.push({ to: manageJobsPath, label: "Manage jobs", icon: BriefcaseBusiness, end: pathname.startsWith(audiencesPath) });
        if (can(permissions.publishJobs)) management.push({ to: audiencesPath, label: "Audiences", icon: Users });
    }
    if (can(permissions.manageForms)) management.push({ to: "/admin/forms", label: "Manage forms", icon: ClipboardList });
    if (can(permissions.reviewSubmissions)) management.push({ to: "/admin/submissions", label: "Submissions", icon: Inbox });
    if (can(permissions.manageRoles)) settings.push({ to: "/admin/access", label: "Roles and access", icon: KeyRound });
    if (user?.role === "admin" && can(permissions.syncStudents)) settings.push({ to: studentSyncPath, label: "Student data sync", icon: RefreshCw });
    if (user?.role === "admin") settings.push({ to: "/admin", label: "Admin account", end: true, icon: Shield });
    const groups = [
        { title: "Workspace", links: workspace },
        { title: "Management", links: management },
        { title: "Settings", links: settings },
    ];
    const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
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
                        <MobileNav links={guestLinks}>
                            {user && <WorkspaceNav groups={groups} mobile />}
                        </MobileNav>
                        <MainNav compact={Boolean(user)} />
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-1">
                        {!hasSignInPanel && guestLinks.length > 0 && (
                            <Button size="sm" variant="ghost" asChild className="hidden md:inline-flex">
                                <NavLink to="/login">Sign in</NavLink>
                            </Button>
                        )}
                        {user && <Button variant="ghost" size="icon" asChild className="w-auto min-w-10 gap-1.5 px-2 aria-[current=page]:bg-accent">
                            <NavLink to={notificationsPath} aria-label={notificationLabel(unread)}>
                                <Bell data-icon="inline-start" aria-hidden />
                                <Unread count={unread} />
                            </NavLink>
                        </Button>}
                        <ModeToggle />
                        <ProfileButton />
                    </div>
                </div>
            </header>
            {user && (
                <aside className={cn("workspace-rail hidden min-h-0 flex-col md:flex", collapsed ? "w-[3.75rem]" : "w-48")}>
                    <div className={cn("mb-5 flex shrink-0 items-center justify-between", collapsed ? "flex-col gap-3" : "pl-1")}>
                        <MainNav sidebar collapsed={collapsed} />
                        <Button size="icon" variant="ghost" className="size-8 shrink-0 text-muted-foreground"
                            title={toggleLabel} aria-label={toggleLabel} aria-expanded={!collapsed} aria-controls="sidebar-links"
                            onClick={() => setCollapsed(!collapsed)}>
                            {collapsed ? <PanelLeftOpen aria-hidden className="size-4" /> : <PanelLeftClose aria-hidden className="size-4" />}
                        </Button>
                    </div>
                    <WorkspaceNav groups={groups} collapsed={collapsed} />
                    <div className={cn("mt-3 flex items-center gap-1 border-t pt-2", collapsed && "flex-col")}>
                        <ProfileButton expanded={!collapsed} />
                        <ModeToggle />
                    </div>
                </aside>
            )}
        </>
    );
}

function notificationLabel(count: number) {
    return count > 0 ? `Notifications, ${count} unread` : "Notifications";
}

function Unread({ count, collapsed }: { count: number; collapsed?: boolean }) {
    if (!count) return null;
    return <Badge aria-hidden className={collapsed
        ? "absolute right-1.5 top-1.5 size-2 p-0"
        : "ml-auto h-5 min-w-5 shrink-0 justify-center px-1 tabular-nums"}>
        {!collapsed && (count > 99 ? "99+" : count)}
    </Badge>;
}

function WorkspaceNav({ groups, mobile = false, collapsed = false }: {
    groups: { title: string; links: Destination[] }[];
    mobile?: boolean;
    collapsed?: boolean;
}) {
    return <nav id={mobile ? undefined : "sidebar-links"} aria-label="Main navigation"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-0.5 py-1">
        {groups.filter(group => group.links.length).map(group => (
            <div key={group.title} role="group" aria-label={group.title}>
                {!collapsed && <p className="mb-1.5 px-2 text-xs font-medium text-muted-foreground">{group.title}</p>}
                <div className="grid gap-0.5">
                    {group.links.map(({ to, label, end, icon: Icon, unread }) => {
                        const name = unread === undefined ? label : notificationLabel(unread);
                        const link = <NavLink key={to} to={to} end={end} title={collapsed ? name : undefined} aria-label={name}
                            className={cn("workspace-nav-link relative flex min-w-0 items-center gap-2.5 rounded-md text-sm transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                                collapsed ? "justify-center" : "px-2", mobile ? "h-11" : "h-9")}>
                            <Icon className="size-4 shrink-0" aria-hidden />
                            {!collapsed && <span className="truncate">{label}</span>}
                            {unread !== undefined && <Unread count={unread} collapsed={collapsed} />}
                        </NavLink>;
                        return mobile ? <SheetClose key={to} asChild>{link}</SheetClose> : link;
                    })}
                </div>
            </div>
        ))}
    </nav>;
}
