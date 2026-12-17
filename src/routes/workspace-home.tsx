import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, BriefcaseBusiness, CalendarClock, ClipboardList, FileText, Inbox, KeyRound, RefreshCw, Users, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { permissions } from "@/auth/permissions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApplicationUpdates } from "./jobs/job-list";
import {
    adminJobPath, audiencesPath, jobApplicantsPath, listJobs, manageJobsPath, myApplicationPath,
    myApplicationsPath, studentJobPath, studentJobsPath, type AdminJob, type DeliveredJob, type StudentApplication,
} from "./jobs/api";
import { notificationsPath } from "./notifications/api";
import { studentSyncPath } from "./student-sync/student-sync";

type HomeProps = { userId: number; firstName: string; admin: boolean; access: string[] };
type Metric = { title: string; count: number; icon: LucideIcon; note: string; partial?: boolean };

function Metrics({ items }: { items: Metric[] }) {
    return <dl className="dashboard-metrics workspace-view-enter">
        {items.map(({ title, count, icon: Icon, note, partial }) => <div key={title} className="dashboard-metric">
            <dt className="flex items-center justify-between gap-2 text-sm font-medium">
                {title}<Icon aria-hidden className="size-4 text-link" />
            </dt>
            <dd className="metric-count">{count.toLocaleString()}{partial && "+"}</dd>
            <dd className="metric-note">{note}</dd>
        </div>)}
    </dl>;
}

// Only request the first page. Account and permission changes must clear the previous preview.
function usePreview<T>(path: string, { userId, admin, access }: HomeProps) {
    return useQuery({
        queryKey: ["home", path, userId, admin, access],
        queryFn: ({ signal }) => listJobs<T>(path, undefined, signal),
        retry: false,
        gcTime: 0,
    });
}

function PreviewState({ error, retry }: { error: boolean; retry: () => void }) {
    return error ? <div className="flex items-center justify-between gap-2 p-5 text-sm" role="alert">
        Couldn’t load this section.<Button variant="outline" size="sm" onClick={retry}>Retry</Button>
    </div> : <div role="status" className="p-5">
        <span className="sr-only">Loading overview…</span>
        <div className="h-20 rounded-lg bg-muted motion-safe:animate-pulse" />
    </div>;
}

function PanelTitle({ title, to }: { title: string; to: string }) {
    return <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <h2 className="font-semibold tracking-tight">{title}</h2>
        <Link className="flex items-center gap-1 text-xs font-medium text-link hover:underline" to={to} aria-label={"View all " + title.toLowerCase()}>
            View all <ArrowRight aria-hidden className="size-3.5" />
        </Link>
    </div>;
}

function shortDate(value: string) {
    return new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function StudentOverview(props: HomeProps) {
    const jobs = usePreview<DeliveredJob>(studentJobsPath, props);
    const applications = usePreview<StudentApplication>(myApplicationsPath, props);
    const posts = jobs.isError ? undefined : jobs.data?.items;
    const now = Date.now();
    const open = posts?.filter(job => job.kind === "job" && job.acceptsApplications && !job.appliedAt &&
        !job.eligibilityReason && (!job.deadline || Date.parse(job.deadline) > now)) ?? [];
    const deadlines = open.filter((job): job is DeliveredJob & { deadline: string } => Boolean(job.deadline))
        .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline));
    const dueSoon = deadlines.filter(job => Date.parse(job.deadline) <= now + 7 * 86_400_000);
    const upcoming = [...deadlines, ...open.filter(job => !job.deadline)].slice(0, 5);
    const records = applications.isError ? undefined : applications.data?.items;
    const partial = Boolean(jobs.data?.nextBefore);
    return <>
        <ApplicationUpdates userId={props.userId} />
        {posts && records && <Metrics items={[
            { title: "Open roles", count: open.length, icon: BriefcaseBusiness, partial, note: "Available to apply" },
            { title: "Due in the next 7 days", count: dueSoon.length, icon: CalendarClock, partial, note: deadlines.length ? "Next · " + shortDate(deadlines[0].deadline) : "No upcoming deadlines" },
            { title: "Applications", count: records.length, icon: ClipboardList, partial: Boolean(applications.data?.nextBefore), note: "Submitted by you" },
        ]} />}
        <div className="dashboard-columns">
            <section className="workspace-panel">
                <PanelTitle title="Open roles" to={studentJobsPath} />
                {!posts ? <PreviewState error={jobs.isError} retry={jobs.refetch} /> : upcoming.length ?
                    <ul className="divide-y workspace-view-enter">{upcoming.map(job => <li key={job.id}>
                        <Link to={studentJobPath(job.id)} className="dashboard-row">
                            <span className="dashboard-icon"><BriefcaseBusiness className="size-4" aria-hidden /></span>
                            <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{job.title}</strong>
                                <span className="block truncate text-xs text-muted-foreground">{[job.company, job.location].filter(Boolean).join(" · ")}</span>
                            </span>
                            <span className="text-xs text-muted-foreground">{job.deadline ? "By " + shortDate(job.deadline) : "View role"}</span>
                        </Link>
                    </li>)}</ul> : <p className="dashboard-empty">No open roles in the latest posts. Check Jobs for all openings and announcements.</p>}
            </section>
            <section className="workspace-panel">
                <PanelTitle title="Recent applications" to={myApplicationsPath} />
                {!records ? <PreviewState error={applications.isError} retry={applications.refetch} /> : records.length ?
                    <ul className="divide-y workspace-view-enter">{records.slice(0, 5).map(record => <li key={record.id}>
                        <Link className="dashboard-row" to={myApplicationPath(record.id)}>
                            <span className="min-w-0 flex-1"><strong className="block truncate font-medium">{record.title}</strong>
                                <span className="block truncate text-xs text-muted-foreground">{record.company} · {shortDate(record.appliedAt)}</span></span>
                            <Badge variant="secondary">{record.updatePending ? "Update due" : record.formSelfReported ? "Self-reported" : "Applied"}</Badge>
                        </Link>
                    </li>)}</ul> : <p className="dashboard-empty">Your applications will appear here after you apply.</p>}
            </section>
        </div>
        {(partial || applications.data?.nextBefore) && <p className="text-xs text-muted-foreground">Counts marked + cover the latest records only. Open the full list to see more.</p>}
    </>;
}

function CoordinatorOverview(props: HomeProps) {
    const jobs = usePreview<AdminJob>(manageJobsPath, props);
    if (jobs.isError || !jobs.data?.items) return <PreviewState error={jobs.isError} retry={jobs.refetch} />;
    const posts = jobs.data.items;
    const published = posts.filter((job): job is AdminJob & { publishedAt: string } => Boolean(job.publishedAt));
    const openings = published.filter(job => job.kind === "job");
    const review = props.access.includes(permissions.viewApplicants);
    const publish = props.access.includes(permissions.publishJobs);
    const upcoming = openings.filter(job => job.deadline && Date.parse(job.deadline) > Date.now());
    const recent = published.slice(0, 6);
    const highest = Math.max(1, ...recent.map(job => job.recipientCount));
    const partial = Boolean(jobs.data.nextBefore);
    return <>
        <Metrics items={[
            publish ? { title: "Drafts", count: posts.length - published.length, icon: FileText, partial, note: "Unpublished posts" }
                : { title: "Upcoming deadlines", count: upcoming.length, icon: CalendarClock, partial, note: "Published jobs with future deadlines" },
            { title: "Job openings", count: openings.length, icon: BriefcaseBusiness, partial, note: "Published opportunities" },
            { title: "Deliveries", count: published.reduce((sum, job) => sum + job.recipientCount, 0), icon: Users, partial, note: "One per recipient per post" },
        ]} />
        <section className="workspace-panel">
            <PanelTitle title="Delivery by post" to={manageJobsPath} />
            {published.length ? <ul className="divide-y workspace-view-enter">{recent.map(job => {
                const isJob = job.kind === "job";
                const title = isJob ? job.title : job.description;
                return <li key={job.id} className="delivery-row">
                    <div className="min-w-0">
                        {publish ? <Link className="block truncate font-medium hover:underline" to={adminJobPath(job.id)}>{title}</Link>
                            : <span className="block truncate font-medium">{title}</span>}
                        <span className="block truncate text-xs text-muted-foreground">{isJob ? job.company : "Announcement"} · {shortDate(job.publishedAt)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="h-2 flex-1 rounded-full bg-muted" aria-hidden>
                            <div className="delivery-fill h-full rounded-full bg-link" style={{ width: (job.recipientCount / highest * 100) + "%" }} />
                        </div>
                        <span className="text-xs tabular-nums">{job.recipientCount.toLocaleString()} {job.recipientCount === 1 ? "student" : "students"}</span>
                    </div>
                    {review && isJob && <Link className="text-xs font-medium text-link hover:underline" aria-label={"View applicants for " + title} to={jobApplicantsPath(job.id)}>View applicants</Link>}
                </li>;
            })}</ul> : <p className="dashboard-empty">Delivery counts will appear here when a post is published.</p>}
        </section>
        {partial && <p className="text-xs text-muted-foreground">Counts marked + cover the latest {posts.length} posts only. Open Manage jobs for earlier posts.</p>}
    </>;
}

export function WorkspaceHome(props: HomeProps) {
    const { admin, access, firstName } = props;
    const can = (key: string) => access.includes(key);
    const jobs = admin && (can(permissions.publishJobs) || can(permissions.viewApplicants));
    const actions = [
        { show: !admin, to: studentJobsPath, icon: BriefcaseBusiness, title: "Browse jobs" },
        { show: jobs, to: manageJobsPath, icon: BriefcaseBusiness, title: "Manage jobs" },
        { show: !admin, to: myApplicationsPath, icon: ClipboardList, title: "My Applications" },
        { show: admin && can(permissions.publishJobs), to: audiencesPath, icon: Users, title: "Audiences" },
        { show: can(permissions.manageForms), to: "/admin/forms", icon: ClipboardList, title: "Manage forms" },
        { show: can(permissions.reviewSubmissions), to: "/admin/submissions", icon: Inbox, title: "Submissions" },
        { show: can(permissions.browseForms), to: "/forms", icon: FileText, title: "Browse forms" },
        { show: can(permissions.manageRoles), to: "/admin/access", icon: KeyRound, title: "Roles and access" },
        { show: admin && can(permissions.syncStudents), to: studentSyncPath, icon: RefreshCw, title: "Student data sync" },
        { show: true, to: notificationsPath, icon: Bell, title: "Notifications" },
    ].filter(action => action.show);
    const [primary, ...links] = actions;
    return <section className="workspace-page dashboard">
        <header className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
                <h1 className="break-words text-2xl font-semibold tracking-tight">{admin ? "Placement overview" : "My opportunities"}</h1>
                <p className="mt-1 break-words text-sm text-muted-foreground">Welcome back, {firstName}.</p>
            </div>
            <Button className="gap-2" asChild><Link to={primary.to}><primary.icon className="size-4" aria-hidden />{primary.title}<ArrowRight className="size-4" aria-hidden /></Link></Button>
        </header>
        {!admin ? <StudentOverview {...props} /> : jobs ? <CoordinatorOverview {...props} /> : null}
        {links.length > 0 && <section>
            <h2 className="mb-3 font-medium">Quick links</h2>
            <div className="dashboard-shortcuts">{links.map(({ to, icon: Icon, title }) =>
                <Link key={to} to={to} className="dashboard-row workspace-panel">
                    <span className="dashboard-icon"><Icon aria-hidden className="size-4" /></span>
                    <span className="flex-1 font-medium">{title}</span><ArrowRight aria-hidden className="size-4 text-muted-foreground" />
                </Link>)}
            </div>
        </section>}
    </section>;
}
