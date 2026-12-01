import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { BriefcaseBusiness, Plus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import { adminJobPath, adminJobsKey, jobDetailKey, listJobs, manageJobsPath, recipientLabel, studentJobsPath, type AdminJob, type Job } from "./api";
import { JobCard } from "./job-card";

export function AdminJobsPage() {
    return <PermissionGuard permission={permissions.publishJobs} admin><AdminJobsList /></PermissionGuard>;
}

function AdminJobsList() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const jobs = useInfiniteQuery({
        queryKey: adminJobsKey,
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
                <h1 className="text-xl font-semibold">Manage jobs</h1>
                <Button type="button" size="sm" disabled={create.isPending} onClick={() => create.mutate()}>
                    <Plus data-icon="inline-start" aria-hidden="true" />
                    {create.isPending ? "Creating…" : "New post"}
                </Button>
            </header>
            {create.isError && <Alert variant="destructive"><AlertDescription>{requestError(create.error, "Could not create the draft.")}</AlertDescription></Alert>}
            {jobs.isPending && <p role="status">Loading jobs…</p>}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load jobs.")}</AlertDescription></Alert>}
            {jobs.isSuccess && items.length === 0 && <JobsEmpty admin />}
            {items.length > 0 && (
                <ul className="divide-y rounded-md border">
                    {items.map(job => (
                        <li key={job.id}>
                            <Link to={adminJobPath(job.id)} className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                                <span className="flex min-w-0 flex-col gap-1">
                                    <span className="break-words text-sm font-medium">{job.kind === "post" ? job.description.trim().slice(0, 100) || "Untitled post" : job.title || "Untitled job opportunity"}</span>
                                    {job.company && <span className="break-words text-xs text-muted-foreground">{job.company}</span>}
                                </span>
                                <span className="flex shrink-0 flex-wrap items-center gap-2">
                                    {job.publishedAt && <span className="text-xs text-muted-foreground">{recipientLabel(job.recipientCount)}</span>}
                                    <Badge variant={job.publishedAt ? "default" : "secondary"}>{job.publishedAt ? "Published" : "Draft"}</Badge>
                                </span>
                            </Link>
                        </li>
                    ))}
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
    const jobs = useInfiniteQuery({
        queryKey: ["deliveredJobs", user?.id],
        queryFn: ({ pageParam, signal }) => listJobs<Job>(studentJobsPath, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
    });
    const ready = jobs.isSuccess && jobs.isFetchedAfterMount;
    const items = ready ? jobs.data.pages.flatMap(page => page.items) : [];

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <h1 className="text-xl font-semibold">Job opportunities</h1>
            {!jobs.isError && !ready && <p role="status">Loading jobs…</p>}
            {jobs.isError && <Alert variant="destructive"><AlertDescription>{requestError(jobs.error, "Could not load job opportunities.")}</AlertDescription></Alert>}
            {ready && items.length === 0 && <JobsEmpty />}
            {items.map(job => <JobCard key={job.id} job={job} />)}
            {ready && jobs.hasNextPage && (
                <Button type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
                    onClick={() => void jobs.fetchNextPage()}>Load more</Button>
            )}
        </section>
    );
}

function JobsEmpty({ admin = false }: { admin?: boolean }) {
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon"><BriefcaseBusiness aria-hidden="true" /></EmptyMedia>
                <EmptyTitle>No job opportunities yet</EmptyTitle>
                <EmptyDescription>{admin ? "Create a post to start drafting." : "Only placement-verified accounts can receive job opportunities."}</EmptyDescription>
            </EmptyHeader>
        </Empty>
    );
}