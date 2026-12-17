import { homeEntry, isCoordinatorPreview } from "@/auth/sign-in-destination";
import { ApplicationUpdates } from "./jobs/job-list";
import { ArrowRight, BriefcaseBusiness, ClipboardList, GraduationCap, Inbox, Users, Bell, ChartNoAxesColumn, CalendarDays, CodeXml, FileText } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Button } from "@/components/ui/button";
import { audiencesPath, manageJobsPath, myApplicationsPath, studentJobsPath } from "./jobs/api";
import { notificationsPath } from "./notifications/api";
import "./welcome.css";

const exampleRole = "Software engineering internship";

function OpeningExample() {
    const details = [
        { icon: GraduationCap, title: "Eligibility", value: "Final-year engineering students" },
        { icon: CalendarDays, title: "Apply by", value: "15 March, 5 pm IST" },
        { icon: FileText, title: "Application", value: "Answer two questions about a project you built." },
    ];
    return <article className="home-example" aria-label="Example opening">
        <div className="flex items-center justify-between gap-2 text-sm font-medium">
            <span className="flex items-center gap-2"><BriefcaseBusiness className="size-4 text-link" aria-hidden />Job opening</span>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Example data</span>
        </div>
        <div className="my-6 flex items-start gap-3 border-y py-6">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-link/10 text-link"><CodeXml aria-hidden /></span>
            <div>
                <h2 className="text-xl font-semibold leading-tight tracking-tight">{exampleRole}</h2>
                <p className="mt-2 text-sm text-muted-foreground">Bengaluru · Hybrid · 6 months</p>
            </div>
        </div>
        <dl className="grid gap-5">
            {details.map(({ icon: Icon, title, value }) => <div key={title} className="grid grid-cols-[1.25rem_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="col-span-2 flex items-center gap-3 font-medium"><Icon aria-hidden className="size-5 text-link" />{title}</dt>
                <dd className="col-start-2 leading-5 text-muted-foreground">{value}</dd>
            </div>)}
        </dl>
    </article>;
}

function ActivityExample() {
    const recipients = 120;
    const applied = 48;
    return <figure className="home-example">
        <figcaption className="flex flex-wrap items-center justify-between gap-2 text-sm font-medium">
            <span className="flex items-center gap-2"><ChartNoAxesColumn className="size-4 text-link" aria-hidden />Application activity</span>
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground">Example data</span>
        </figcaption>
        <p className="mt-6 border-t pt-5 text-sm font-medium">{exampleRole}</p>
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

function WorkspaceHome({ userId, admin, access }: { userId: number; admin: boolean; access: string[] }) {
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
        {!admin && <ApplicationUpdates userId={userId} />}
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
    if (user) return <WorkspaceHome userId={user.id} admin={user.role === "admin"} access={user.permissions} />;
    if (isPending || signingIn) return <p className="m-auto text-sm text-muted-foreground" role="status">Loading your workspace…</p>;

    return <PublicHome />;
}

function PublicHome() {
    const { search } = useLocation();
    const coordinator = isCoordinatorPreview(search);
    const navigate = useNavigate();
    function selectView(admin: boolean) {
        const params = new URLSearchParams(search);
        if (admin) params.set("view", "coordinator");
        else params.delete("view");
        navigate({ search: params.toString() }, { replace: true });
    }
    const steps = coordinator ? [
        ["Choose your audience", "Preview the students who match your criteria before publishing."],
        ["Check delivery", "See how many students received each opening in Manage jobs."],
        ["Review applicants", "Check who applied and decide whether a reminder would help."],
    ] : [
        ["Explore jobs", "See the roles your college shared with you and check the requirements."],
        ["Apply before the deadline", "Follow the instructions for each role and look for a dated confirmation."],
        ["Check for updates", "Open My Applications to review your answers or respond to new questions."],
    ];

    return <section className="welcome mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-10">
        <div className="welcome-hero grid items-center gap-10 py-10 lg:grid-cols-[1.18fr_1fr] lg:gap-14 lg:py-16">
            <div>
                <div role="group" aria-label="Explore campus placements" className="inline-flex gap-1 rounded-xl border bg-muted p-1">
                    <button className="home-role" aria-pressed={!coordinator} onClick={() => selectView(false)}>
                        <GraduationCap aria-hidden className="size-4" />Students
                    </button>
                    <button className="home-role" aria-pressed={coordinator} onClick={() => selectView(true)}>
                        <Users aria-hidden className="size-4" />Coordinators
                    </button>
                </div>
                <div key={String(coordinator)} className="workspace-view-enter">
                    <h1 className="my-6 font-semibold" aria-live="polite">{coordinator
                        ? <>Reach students.<br /><span className="text-link">Track interest.</span></>
                        : <>Find a role<br /><span className="text-link">that fits you.</span></>}</h1>
                    <p className="max-w-lg text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">{coordinator
                        ? "Share openings with eligible students. See how many received each post and who applied before the deadline."
                        : "Explore jobs and internships shared by your college. Check eligibility, apply and keep track of every application."}</p>
                    <div className="mt-7 flex flex-wrap gap-3 max-sm:flex-col">
                        <Button size="lg" className="gap-2" asChild>
                            <Link to={coordinator ? homeEntry.admin : homeEntry.student}>
                                {coordinator ? "Coordinator sign-in" : "Student sign-in"} <ArrowRight data-icon="inline-end" aria-hidden />
                            </Link>
                        </Button>
                        {!coordinator && <Button size="lg" variant="outline" asChild><Link to={homeEntry.register}>Create an account</Link></Button>}
                    </div>
                </div>
            </div>
            <div key={coordinator ? "activity" : "opening"} className="home-preview workspace-view-enter">
                {coordinator ? <ActivityExample /> : <OpeningExample />}
            </div>
        </div>
        <ol key={coordinator ? "publish" : "apply"} className="workspace-view-enter grid gap-7 border-t py-9 md:grid-cols-3 lg:gap-14">
            {steps.map(([title, detail], index) => <li key={title}>
                <h2 className="flex items-center gap-3 font-semibold tracking-tight">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-link/10 text-sm text-link">{index + 1}</span>{title}
                </h2>
                <p className="mt-2 pl-10 text-sm leading-6 text-muted-foreground">{detail}</p>
            </li>)}
        </ol>
    </section>;
}
