import { useInfiniteQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { listApplicants, manageJobsPath } from "./api";

export function JobApplicantsPage() {
    const { id } = useParams();
    const jobID = Number(id);
    return (
        <PermissionGuard permission={permissions.viewApplicants} admin>
            <section className="workspace-page mx-auto max-w-4xl">
                <Button variant="ghost" size="sm" asChild className="self-start">
                    <Link to={manageJobsPath}>Manage jobs</Link>
                </Button>
                <h1 className="text-xl font-semibold">Applicants</h1>
                {Number.isSafeInteger(jobID) && jobID > 0
                    ? <Applicants id={jobID} />
                    : <p>Job opportunity unavailable.</p>}
            </section>
        </PermissionGuard>
    );
}

function Applicants({ id }: { id: number }) {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const applicants = useInfiniteQuery({
        queryKey: ["jobApplicants", user?.id, id],
        queryFn: ({ pageParam, signal }) => listApplicants(id, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
        gcTime: 0,
    });
    const ready = applicants.isFetchedAfterMount && applicants.isSuccess;
    const job = ready ? applicants.data.pages[0] : undefined;
    const items = ready ? applicants.data.pages.flatMap(page => page.items) : [];

    return (
        <>
            {!applicants.isError && !ready && <p role="status">Loading applicants…</p>}
            {applicants.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(applicants.error, "Could not load applicants.")}</AlertDescription>
                </Alert>
            )}
            {job && <h2 className="text-sm text-muted-foreground">{job.title} · {job.company}</h2>}
            {ready && items.length === 0 && <p>No applications yet.</p>}
            {items.length > 0 && (
                <ul aria-label="Job applicants" className="divide-y rounded-md border">
                    {items.map(applicant => (
                        <li key={applicant.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4">
                            <div className="flex min-w-0 flex-col gap-1 break-words">
                                <span className="text-sm font-medium">{applicant.firstName} {applicant.lastName}</span>
                                <span className="text-sm text-muted-foreground">{applicant.email}</span>
                                {applicant.formSelfReported && <span className="text-xs text-muted-foreground">Google Forms submission · self-reported</span>}
                            </div>
                            <time className="text-xs text-muted-foreground" dateTime={applicant.appliedAt}>
                                {new Date(applicant.appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                            </time>
                        </li>
                    ))}
                </ul>
            )}
            {applicants.isFetchedAfterMount && applicants.hasNextPage && (
                <Button type="button" variant="outline" className="self-start" disabled={applicants.isFetching}
                    onClick={() => void applicants.fetchNextPage()}>
                    {applicants.isFetchingNextPage ? "Loading…" : "Load more applicants"}
                </Button>
            )}
        </>
    );
}
