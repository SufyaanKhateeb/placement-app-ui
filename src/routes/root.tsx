import { ArrowRight, BriefcaseBusiness, ClipboardList, GraduationCap, Inbox, Users, Bell, ChartNoAxesColumn } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Button } from "@/components/ui/button";
import { audiencesPath, manageJobsPath, myApplicationsPath, studentJobsPath } from "./jobs/api";
import { notificationsPath } from "./notifications/api";
import "./welcome.css";

function ActivityExample() {
    const recipients = 120;
    const applied = 48;
    return <figure className="activity-example rounded-2xl border bg-card p-5 text-card-foreground shadow-sm sm:p-7">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span className="flex items-center gap-2"><ChartNoAxesColumn className="size-4 text-link" aria-hidden />Application activity</span>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Example data</span>
        </figcaption>
        <p className="mt-6 border-t pt-5 text-sm font-medium">Software engineering internship</p>
        <p className="mt-2 flex flex-wrap items-baseline gap-2 text-sm text-muted-foreground">
            <strong className="text-5xl font-semibold tracking-tight text-foreground">{100 * applied / recipients}%</strong> of recipients applied
        </p>
        <div aria-hidden className="activity-dots my-6">
            {Array.from({ length: recipients }, (_, index) =>
                <span key={index} className={index < applied ? "bg-link" : "bg-muted-foreground/25"} />)}
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-link" />{applied} applied</span>
            <span className="flex items-center gap-2"><span className="size-2.5 rounded-full bg-muted-foreground/25" />{recipients - applied} haven’t applied</span>
        </div>
        <p className="mt-4 text-xs leading-5 text-muted-foreground">Each dot represents one of the {recipients} students who received the opening.</p>
    </figure>;
}

function WorkspaceHome({ admin, access }: { admin: boolean; access: string[] }) {
    const can = (permission: string) => access.includes(permission);
    const publish = can(permissions.publishJobs);
    const review = can(permissions.viewApplicants);
    const actions = [
        { show: !admin, to: studentJobsPath, icon: BriefcaseBusiness, title: "Browse jobs", detail: "Check requirements and deadlines for openings shared with you." },
        { show: !admin, to: myApplicationsPath, icon: ClipboardList, title: "My Applications", detail: "Review your submissions and check for requested updates." },
        { show: admin && (publish || review), to: manageJobsPath, icon: BriefcaseBusiness, title: "Manage jobs",
            detail: review ? "Check how many students received each opening and see who applied." : "Publish openings and check how many students received each one." },
        { show: admin && publish, to: audiencesPath, icon: Users, title: "Audiences", detail: "Choose which students receive an opening and preview the group." },
        { show: can(permissions.manageForms), to: "/admin/forms", icon: ClipboardList, title: "Manage forms", detail: "Build application forms and edit drafts." },
        { show: can(permissions.reviewSubmissions), to: "/admin/submissions", icon: Inbox, title: "Submissions", detail: "Review student answers and request changes." },
        { show: can(permissions.browseForms), to: "/forms", icon: ClipboardList, title: "Browse forms", detail: "Find forms shared with you." },
        { show: true, to: notificationsPath, icon: Bell, title: "Notifications", detail: "Read the latest updates from your workspace." },
    ];
    return <section className="workspace-page">
        <div className="workspace-page-heading"><h1>{admin ? "Placement coordination" : "My campus placements"}</h1></div>
        <div className="grid gap-4 lg:grid-cols-2">
            {actions.filter(action => action.show).map(({ to, icon: Icon, title, detail }) =>
                <Link key={to} to={to} className="group flex items-start gap-4 rounded-xl border bg-card p-5 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring">
                    <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-link" />
                    <div><h2 className="font-medium">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{detail}</p></div>
                    <ArrowRight aria-hidden className="ml-auto mt-1 size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
                </Link>)}
        </div>
    </section>;
}

export default function Root() {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    const signingIn = useAuthStore(store => store.isAuthenticated);
    if (user) return <WorkspaceHome admin={user.role === "admin"} access={user.permissions} />;
    if (isPending || signingIn) return <p className="m-auto text-sm text-muted-foreground" role="status">Loading your workspace…</p>;

    return <section className="welcome mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="welcome-hero grid items-center gap-10 py-12 lg:grid-cols-[1.18fr_1fr] lg:gap-14 lg:py-20">
            <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-link">Campus placements</p>
                <h1 className="my-6 font-semibold">Who’s hiring?<br /><span className="text-link">Who’s applying?</span></h1>
                <p className="max-w-lg text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">Find jobs and internships through your college and track your applications. Placement coordinators can share each opening with eligible students and see who applies.</p>
                <div className="mt-8 flex flex-wrap gap-3 max-sm:flex-col">
                    <Button size="lg" className="gap-2" asChild><Link to="/login">Student sign-in <ArrowRight data-icon="inline-end" aria-hidden /></Link></Button>
                    <Button size="lg" variant="outline" asChild><Link to="/admin/login">Coordinator sign-in</Link></Button>
                </div>
                <p className="mt-4 text-sm text-muted-foreground">New student? <Link className="font-medium text-link hover:underline" to="/register">Create an account</Link></p>
            </div>
            <ActivityExample />
        </div>
        <div className="grid gap-8 border-t py-10 md:grid-cols-2 lg:gap-20">
            <section>
                <p className="flex items-center gap-2 text-sm font-medium text-link"><GraduationCap aria-hidden className="size-5" />For students</p>
                <h2 className="mb-2 mt-4 text-2xl font-semibold tracking-tight">Find a role that fits</h2>
                <p className="max-w-lg leading-7 text-muted-foreground">Check the requirements and deadline before you apply. Open My Applications to review what you submitted and see whether you need to update an answer.</p>
            </section>
            <section>
                <p className="flex items-center gap-2 text-sm font-medium text-link"><Users aria-hidden className="size-5" />For placement coordinators</p>
                <h2 className="mb-2 mt-4 text-2xl font-semibold tracking-tight">Track participation by opening</h2>
                <p className="max-w-lg leading-7 text-muted-foreground">Choose a group, such as final-year engineering students. Compare the number of students who received the opening with the number who applied. Use that gap to decide when to send a reminder.</p>
            </section>
        </div>
    </section>;
}
