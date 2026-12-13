import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BriefcaseBusiness, Plus, Search } from "lucide-react";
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
    studentJobPath, studentJobsPath, type AdminJob, type DeliveredJob, type PendingApplicationUpdate,
} from "./api";
import { JobCard } from "./job-card";
import { JobApplication } from "./job-application";

export function AdminJobsPage() {
    return <PermissionGuard permission={[permissions.publishJobs, permissions.viewApplicants]} admin><AdminJobsList /></PermissionGuard>;
}

function AdminJobsList() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const canPublish = user?.permissions.includes(permissions.publishJobs);
    const canViewApplicants = user?.permissions.includes(permissions.viewApplicants);
    const jobs = useInfiniteQuery({
        queryKey: [...adminJobsKey, user?.id, canPublish],
        queryFn: ({ pageParam, signal }) => listJobs<AdminJob>(manageJobsPath, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
    });
    const create = useMutation({
        mutationFn: async () => (await api.post<AdminJob>(manageJobsPath, { kind: "post" })).data,
        onSuccess: job => {
            queryClient.setQueryData(jobDetailKey(job.id), job);
            void queryClient.invalidateQueries({ queryKey: adminJobsKey });
            navigate(adminJobPath(job.id));
        },
    });
    const items = jobs.data?.pages.flatMap(page => page.items) ?? [];

    return (
        <section className="workspace-page mx-auto max-w-4xl">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="mr-auto text-xl font-semibold">Manage jobs</h1>
                {canPublish && <Button asChild variant="outline" size="sm"><Link to="/admin/jobs/audiences">Audience Builder</Link></Button>}
                {canPublish && <Button type="button" size="sm" disabled={create.isPending} onClick={() => create.mutate()}>
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    {create.isPending ? "Creating…" : "New post"}
                </Button>}
            </header>
            {create.isError && <Alert variant="destructive"><AlertDescription>{requestError(create.error, "Could not create the draft.")}</AlertDescription></Alert>}
            {jobs.isPending && <p role="status">Loading jobs…</p>}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load jobs.")}</AlertDescription></Alert>}
            {jobs.isSuccess && items.length === 0 && <JobsEmpty admin canPublish={canPublish} />}
            {items.length > 0 && (
                <ul className="divide-y rounded-md border">
                    {items.map(job => {
                        const title = job.kind === "post" ? job.description.trim().slice(0, 100) || "Untitled post" : job.title || "Untitled job opportunity";
                        const details = <>
                            <span className="flex min-w-0 flex-col gap-1">
                                <span className="break-words text-sm font-medium">{title}</span>
                                {job.company && <span className="break-words text-xs text-muted-foreground">{job.company}</span>}
                            </span>
                            <span className="flex shrink-0 flex-wrap items-center gap-2">
                                {job.publishedAt && <span className="text-xs text-muted-foreground">{recipientLabel(job.recipientCount)}</span>}
                                <Badge variant={job.publishedAt ? "default" : "secondary"}>{job.publishedAt ? "Published" : "Draft"}</Badge>
                            </span>
                        </>;
                        const row = "flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3 p-4";
                        return (
                            <li key={job.id} className="flex flex-wrap items-center">
                                {canPublish
                                    ? <Link to={adminJobPath(job.id)} className={row + " hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"}>{details}</Link>
                                    : <div className={row}>{details}</div>}
                                {canViewApplicants && job.kind === "job" && job.publishedAt && (
                                    <Button variant="outline" size="sm" className="m-2 mr-4" asChild>
                                        <Link to={jobApplicantsPath(job.id)} aria-label={`View applicants for ${title}`}>View applicants</Link>
                                    </Button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            )}
            {jobs.hasNextPage && (
                <Button type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
                    onClick={() => void jobs.fetchNextPage()}>Load more</Button>
            )}
        </section>
    );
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
        <section className="workspace-page mx-auto max-w-3xl">
            <h1 className="text-xl font-semibold">Job opportunities</h1>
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
            {!jobs.isError && !ready && <p role="status">Loading jobs…</p>}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load job opportunities.")}</AlertDescription></Alert>}
            {ready && items.length === 0 && (search ? <p role="status" className="text-sm text-muted-foreground">No jobs match your search.</p> : <JobsEmpty />)}
            {items.length > 0 && (
                <ul className="flex min-w-0 flex-col gap-3">
                    {items.map(job => (
                        <li key={job.id}>
                            <JobCard job={job} detailPath={studentJobPath(job.id)} iconPath={jobCompanyIconPath(job.id)}
                                action={<JobApplication job={job} />} />
                        </li>
                    ))}
                </ul>
            )}
            {ready && jobs.hasNextPage && (
                <Button type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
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
        <section className="workspace-page mx-auto max-w-3xl">
            <Button variant="ghost" size="sm" className="w-fit" asChild>
                <Link to={studentJobsPath}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Job opportunities</Link>
            </Button>
            {!valid || job.isError
                ? <Alert variant="destructive"><AlertDescription>Job opportunity unavailable.</AlertDescription></Alert>
                : !ready && <p role="status">Loading job opportunity…</p>}
            {ready && (
                <JobCard key={id} job={job.data} detail titleRef={heading} iconPath={jobCompanyIconPath(id)}
                    action={<JobApplication job={job.data} />} />
            )}
        </section>
    );
}

function ApplicationUpdates({ userId }: { userId: number }) {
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
                        <Button type="button" size="sm" variant="outline" className="mt-2"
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
                <EmptyTitle>No job opportunities yet</EmptyTitle>
                {canPublish && <EmptyDescription>Create a post to start drafting.</EmptyDescription>}
                {!admin && <EmptyDescription>Only placement-verified accounts can receive job opportunities.</EmptyDescription>}
            </EmptyHeader>
        </Empty>
    );
}
