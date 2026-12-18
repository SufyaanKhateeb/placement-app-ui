import Loading from "@/components/ui/loading";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BriefcaseBusiness, ChevronRight, Megaphone, Plus, Search, Trash2, Users, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import {
    adminJobPath, adminJobsKey, applicationUpdatesKey, applicationUpdatesPath, jobApplicantsPath,
    jobApplicationPath, jobCompanyIconPath, jobDetailKey, listJobs, manageJobsPath, recipientLabel,
    studentJobPath, studentJobsPath, type Job, type DeliveredJob, type PendingApplicationUpdate,
} from "./api";
import { JobCard } from "./job-card";
import { JobApplication } from "./job-application";

export function AdminJobsPage() {
    return <PermissionGuard permission={[permissions.publishJobs, permissions.viewApplicants]} admin><PostList /></PermissionGuard>;
}

const myPostsPath = "/my-posts";
type PostSummary = Job & { recipientCount?: number };

export function MyPostsPage() {
    return <PostList own />;
}

function PostList({ own = false }: { own?: boolean }) {
    const navigate = useNavigate();
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const canPublish = !own && user?.permissions.includes(permissions.publishJobs);
    const canViewApplicants = !own && user?.permissions.includes(permissions.viewApplicants);
    const jobs = useInfiniteQuery({
        queryKey: [...adminJobsKey, user?.accountType, user?.id, canPublish, own],
        queryFn: ({ pageParam, signal }) => listJobs<PostSummary>(own ? myPostsPath : manageJobsPath, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
    });
    const [status, setStatus] = useState("All");
    const [query, setQuery] = useState("");
    const items = jobs.data?.pages.flatMap(page => page.items) ?? [];
    const term = query.trim().toLowerCase();
    const visible = items.filter(job => {
        if (status !== "All" && (status === "Published") !== Boolean(job.publishedAt)) return false;
        return !term || [job.title, job.company, job.description].some(value => value?.toLowerCase().includes(term));
    });

    return (
        <section className="workspace-page">
            <header className="flex flex-wrap items-center gap-3">
                <div className="mr-auto">
                    {own && <Link className="mb-2 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground" to={studentJobsPath}>
                        <ArrowLeft className="size-3.5" aria-hidden />Jobs
                    </Link>}
                    <h1 className="text-xl font-semibold tracking-tight">{own ? "My posts" : "Manage posts"}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{own ? "Drafts and published posts you created." : canPublish
                        ? "Create opportunities and announcements for students."
                        : "Browse published opportunities and review applicants."}</p>
                </div>
                {canPublish && <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm" className="gap-2">
                        <Link to="/admin/jobs/audiences"><Users data-icon="inline-start" aria-hidden />Audience Builder</Link>
                    </Button>
                    <Button size="sm" className="gap-1.5" onClick={() => navigate(manageJobsPath + "/new")}>
                        <Plus data-icon="inline-start" aria-hidden />New post
                    </Button>
                </div>}
            </header>
            {jobs.isPending && <Loading label="Loading posts" />}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load posts.")}</AlertDescription></Alert>}
            {jobs.isSuccess && items.length === 0 && <JobsEmpty admin canPublish={canPublish} />}
            {items.length > 0 && <div className="grid min-w-0 gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    {(canPublish || own) && <div role="group" aria-label="Publication status" className="inline-flex rounded-lg bg-muted p-1">
                        {["All", "Drafts", "Published"].map(value => (
                            <Button key={value} size="sm" variant="ghost" aria-pressed={status === value}
                                className="h-8 rounded-md text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm motion-safe:[transition-duration:120ms] motion-safe:ease-out motion-reduce:transition-none"
                                onClick={() => setStatus(value)}>{value}</Button>
                        ))}
                    </div>}
                    <div className="relative w-full sm:w-72">
                        <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
                        <Input type="search" className="h-9 pl-9" aria-label="Search posts" placeholder="Search title, company or text"
                            value={query} onChange={event => setQuery(event.target.value)} />
                    </div>
                </div>
                <div className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
                    <div className="flex items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                        <span className="font-medium">Jobs and posts</span>
                        <span role="status">{visible.length} of {items.length}{jobs.hasNextPage ? " loaded" : ""}</span>
                    </div>
                    {visible.length ? <ul key={status} className="workspace-view-enter divide-y">
                        {visible.map(job => <AdminPostRow key={job.id} job={job} own={own} canPublish={!!canPublish} canViewApplicants={!!canViewApplicants} />)}
                    </ul> : <div className="grid justify-items-center gap-3 px-4 py-10 text-center text-sm">
                        <p>{jobs.hasNextPage ? "No matches in the loaded posts." : "No posts match these filters."}</p>
                        <Button variant="outline" size="sm" className="gap-1" onClick={() => { setStatus("All"); setQuery(""); }}>
                            <X data-icon="inline-start" aria-hidden />Clear filters
                        </Button>
                    </div>}
                </div>
            </div>}
            {jobs.hasNextPage && (
                <Button pending={jobs.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
                    onClick={() => void jobs.fetchNextPage()}>Load more</Button>
            )}
        </section>
    );
}

function AdminPostRow({ job, own, canPublish, canViewApplicants }: { job: PostSummary; own: boolean; canPublish: boolean; canViewApplicants: boolean }) {
    const isJob = job.kind === "job";
    const title = isJob ? job.title || "Untitled job opportunity" : job.description.trim().slice(0, 100) || "Untitled post";
    const Icon = isJob ? BriefcaseBusiness : Megaphone;
    const applicants = canViewApplicants && isJob && job.publishedAt;
    return <li className="list-row group relative flex flex-wrap items-center gap-x-3 gap-y-1.5 hover:bg-muted/40 focus-within:bg-muted/40 motion-safe:transition-colors motion-safe:[transition-duration:120ms] motion-safe:ease-out">
        <div className="flex min-w-0 basis-full items-center gap-3 min-[940px]:flex-1">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg border bg-background text-muted-foreground">
                <Icon className="size-[18px]" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-medium">
                    {canPublish ? <Link to={adminJobPath(job.id)} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">{title}</Link> : title}
                </h2>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                    {isJob ? job.company || "Job opportunity" : "Announcement"}
                    {job.publishedAt && <> · <time dateTime={job.publishedAt}>{new Date(job.publishedAt).toLocaleDateString(undefined, { dateStyle: "medium" })}</time></>}
                </p>
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground min-[940px]:w-52 min-[940px]:justify-between">
            <Badge variant="outline" className={job.publishedAt ? "gap-1.5 text-success" : "gap-1.5 text-muted-foreground"}>
                <span className="size-1.5 rounded-full bg-current" />{job.publishedAt ? "Published" : "Draft"}
            </Badge>
            {job.publishedAt && job.recipientCount != null && <span className="flex items-center gap-1.5 tabular-nums"><Users aria-hidden className="size-3.5" />{recipientLabel(job.recipientCount)}</span>}
        </div>
        {canViewApplicants && <div className="ml-auto flex justify-end empty:hidden min-[940px]:w-36 min-[940px]:empty:block">
            {applicants && <Button variant="outline" size="sm" className="relative" asChild>
                <Link to={jobApplicantsPath(job.id)} aria-label={`View applicants for ${title}`}>View applicants</Link>
            </Button>}
        </div>}
        {(own || canPublish) && <DeletePost job={job} title={title} own={own} />}
        {canPublish && <ChevronRight aria-hidden className="hidden size-4 text-muted-foreground motion-safe:transition-transform motion-safe:[transition-duration:120ms] motion-safe:ease-out motion-safe:group-hover:translate-x-0.5 min-[940px]:block" />}
    </li>;
}

function DeletePost({ job, title, own }: { job: Job; title: string; own: boolean }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const client = useQueryClient();
    const remove = useMutation({
        mutationFn: () => api.delete(own ? myPostsPath + "/" + job.id : adminJobPath(job.id)),
        onSuccess: () => {
            dialog.current?.close();
            client.removeQueries({ queryKey: jobDetailKey(job.id) });
            void client.invalidateQueries({ queryKey: adminJobsKey });
            void client.invalidateQueries({ queryKey: ["home"] });
            if (job.publishedAt) {
                for (const key of ["deliveredJobs", "deliveredJob", "notifications", "applicationUpdates", "/my-applications"]) {
                    void client.invalidateQueries({ queryKey: [key] });
                }
            }
        },
    });
    return <>
        <Button className="relative ml-auto size-9 text-muted-foreground hover:text-destructive" size="icon" variant="ghost"
            aria-label={`Delete ${title}`} title="Delete post" onClick={() => { remove.reset(); dialog.current?.showModal(); }}>
            <Trash2 className="size-4" aria-hidden />
        </Button>
        <dialog ref={dialog} aria-labelledby={`delete-${job.id}`} onCancel={event => { if (remove.isPending) event.preventDefault(); }}
            className="workspace-view-enter fixed m-auto w-[min(26rem,90vw)] rounded-xl border bg-card p-5 text-card-foreground shadow-lg backdrop:bg-black/50">
            <h3 id={`delete-${job.id}`} className="font-semibold">Delete {job.publishedAt ? "post" : "draft"}?</h3>
            <p className="mt-2 break-words text-sm">{title}</p>
            <p className="my-3 text-sm text-muted-foreground">
                {job.publishedAt && "This removes the post from student feeds. "}
                {job.publishedAt && job.kind === "job" && "Existing applications stay in student history. "}
                This cannot be undone.
            </p>
            {remove.isError && <Alert variant="destructive"><AlertDescription>{requestError(remove.error, "Could not delete the post.")}</AlertDescription></Alert>}
            <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" size="sm" disabled={remove.isPending} onClick={() => dialog.current?.close()}>Cancel</Button>
                <Button variant="destructive" size="sm" pending={remove.isPending} disabled={remove.isPending} onClick={() => remove.mutate()}>Delete</Button>
            </div>
        </dialog>
    </>;
}

export function StudentJobsPage() {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const searchField = useRef<HTMLInputElement>(null);
    const jobs = useInfiniteQuery({
        queryKey: ["deliveredJobs", user?.id, user?.accountType, user?.role, search],
        queryFn: ({ pageParam, signal }) => listJobs<DeliveredJob>(studentJobsPath, pageParam, signal, search || undefined),
        enabled: Boolean(user),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
    });
    const ready = jobs.isSuccess && jobs.isFetchedAfterMount;
    const items = ready ? jobs.data.pages.flatMap(page => page.items) : [];

    return (
        <section className="workspace-page">
            <header className="page-intro">
                <div className="flex items-center justify-between gap-2">
                    <h1>Job opportunities</h1>
                    <Button asChild variant="outline" size="sm"><Link to={studentJobsPath + myPostsPath}>My posts</Link></Button>
                </div>
                <p>Explore roles and announcements shared by your college.</p>
            </header>
            {user && <ApplicationUpdates userId={user.id} />}
            <form role="search" aria-label="Job opportunities" className="flex flex-wrap items-center gap-2"
                onSubmit={event => {
                    event.preventDefault();
                    setSearch(searchInput.trim());
                }}>
                <Input ref={searchField} type="search" aria-label="Job title or company" placeholder="Search by job title or company"
                    className="min-w-40 flex-1" maxLength={160} value={searchInput}
                    onChange={event => setSearchInput(event.target.value)} />
                <Button type="submit" variant="outline"><Search data-icon="inline-start" aria-hidden="true" />Search</Button>
                {search && <Button type="button" variant="ghost" onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    searchField.current?.focus();
                }}>Clear search</Button>}
            </form>
            {!jobs.isError && !ready && <Loading label="Loading jobs" />}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load job opportunities.")}</AlertDescription></Alert>}
            {ready && items.length === 0 && (search ? <p role="status" className="text-sm text-muted-foreground">No jobs match your search.</p> : <JobsEmpty />)}
            {items.length > 0 && (
                <ul key={search} className="flex min-w-0 flex-col gap-3">
                    {items.map(job => (
                        <li key={job.id}>
                            <JobCard job={job} detailPath={studentJobPath(job.id)} iconPath={jobCompanyIconPath(job.id)}
                                action={<JobApplication job={job} />} />
                        </li>
                    ))}
                </ul>
            )}
            {ready && jobs.hasNextPage && (
                <Button pending={jobs.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
                    onClick={() => void jobs.fetchNextPage()}>Load more</Button>
            )}
        </section>
    );
}

export function StudentJobPage() {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const id = Number(useParams().id);
    const valid = Number.isSafeInteger(id) && id > 0;
    const heading = useRef<HTMLHeadingElement>(null);
    const job = useQuery({
        queryKey: ["deliveredJob", user?.accountType, user?.role, user?.id, id],
        queryFn: async ({ signal }) => (await api.get<DeliveredJob>(studentJobPath(id), { signal })).data,
        enabled: valid && Boolean(user),
        gcTime: 0,
        retry: false,
    });
    const ready = job.isSuccess && job.isFetchedAfterMount;
    useEffect(() => {
        if (ready) heading.current?.focus();
    }, [id, ready]);
    return (
        <section className="workspace-page">
            <Button variant="ghost" size="sm" className="w-fit" asChild>
                <Link to={studentJobsPath}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Job opportunities</Link>
            </Button>
            {!valid || job.isError
                ? <Alert variant="destructive"><AlertDescription>Job opportunity unavailable.</AlertDescription></Alert>
                : !ready && <Loading label="Loading job opportunity" />}
            {ready && (
                <JobCard key={id} job={job.data} detail titleRef={heading} iconPath={jobCompanyIconPath(id)}
                    action={<JobApplication job={job.data} />} />
            )}
        </section>
    );
}

export function ApplicationUpdates({ userId }: { userId: number }) {
    const updates = useInfiniteQuery({
        queryKey: applicationUpdatesKey(userId),
        queryFn: ({ pageParam, signal }) => listJobs<PendingApplicationUpdate>(applicationUpdatesPath, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        staleTime: 0,
        retry: false,
    });
    if (!updates.isFetchedAfterMount) return null;
    const items = updates.data?.pages.flatMap(page => page.items) ?? [];
    if (items.length === 0 && !updates.isError) return null;

    return (
        <div className="flex flex-col gap-2">
            {items.length > 0 && !updates.isRefetchError && (
                <Alert role="region" aria-labelledby="application-updates-heading">
                    <h2 id="application-updates-heading" className="mb-1 text-sm font-semibold">Application updates</h2>
                    <AlertDescription>These employers have new or changed questions. Update your application before the deadline.</AlertDescription>
                    <ul className="divide-y">
                        {items.map(job => (
                            <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                <span className="min-w-0 break-words text-sm">{job.title}{job.company && " · " + job.company}</span>
                                <Button size="sm" variant="outline" asChild>
                                    <Link to={jobApplicationPath(job.id)} aria-label={`Update application for ${job.title}`}>Update application</Link>
                                </Button>
                            </li>
                        ))}
                    </ul>
                    {updates.hasNextPage && (
                        <Button pending={updates.isFetchingNextPage} type="button" size="sm" variant="outline" className="mt-2"
                            disabled={updates.isFetching} onClick={() => void updates.fetchNextPage()}>Load more application updates</Button>
                    )}
                </Alert>
            )}
            {updates.isError && (
                <Alert variant="destructive"><AlertDescription className="flex flex-wrap items-center gap-2">
                    {requestError(updates.error, "Could not load application updates.")}
                    <Button type="button" size="sm" variant="outline" disabled={updates.isFetching}
                        onClick={() => void updates.refetch()}>Retry</Button>
                </AlertDescription></Alert>
            )}
        </div>
    );
}

function JobsEmpty({ admin = false, canPublish = false }: { admin?: boolean; canPublish?: boolean }) {
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon"><BriefcaseBusiness aria-hidden="true" /></EmptyMedia>
                <EmptyTitle>{admin ? "No posts yet" : "No job opportunities yet"}</EmptyTitle>
                {canPublish && <EmptyDescription>Choose New post to start writing.</EmptyDescription>}
                {!admin && <EmptyDescription>Only placement-verified accounts can receive job opportunities.</EmptyDescription>}
            </EmptyHeader>
        </Empty>
    );
}
