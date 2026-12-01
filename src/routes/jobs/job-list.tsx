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
import { adminJobPath, adminJobsKey, jobApplicantsPath, jobDetailKey, listJobs, manageJobsPath, recipientLabel, studentJobsPath, type AdminJob, type DeliveredJob } from "./api";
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
                <h1 className="text-xl font-semibold">Manage jobs</h1>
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
    const jobs = useInfiniteQuery({
        queryKey: ["deliveredJobs", user?.id],
        queryFn: ({ pageParam, signal }) => listJobs<DeliveredJob>(studentJobsPath, pageParam, signal),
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
            {items.map(job => (
                <JobCard key={job.id} job={job}>
                    {job.kind === "job" && <JobApplication job={job} />}
                </JobCard>
            ))}
            {ready && jobs.hasNextPage && (
                <Button type="button" variant="outline" className="self-start" disabled={jobs.isFetching}
                    onClick={() => void jobs.fetchNextPage()}>Load more</Button>
            )}
        </section>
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
