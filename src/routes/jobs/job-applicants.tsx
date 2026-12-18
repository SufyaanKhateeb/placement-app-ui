import Loading from "@/components/ui/loading";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import { AnswerForm } from "@/routes/forms/form-preview";
import { jobApplicantsPath, listApplicants, manageJobsPath, type ApplicationView } from "./api";

export function JobApplicantsPage() {
    const { id } = useParams();
    const jobID = Number(id);
    return (
        <PermissionGuard permission={permissions.viewApplicants} admin>
            <section className="workspace-page mx-auto max-w-4xl">
                <Button variant="ghost" size="sm" asChild className="self-start">
                    <Link to={manageJobsPath}>Manage jobs</Link>
                </Button>
                <header className="page-intro"><h1>Applicants</h1><p>Review application dates and submitted answers.</p></header>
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
            {!applicants.isError && !ready && <Loading label="Loading applicants" />}
            {applicants.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(applicants.error, "Could not load applicants.")}</AlertDescription>
                </Alert>
            )}
            {job && <h2 className="text-sm text-muted-foreground">{job.title} · {job.company}</h2>}
            {ready && items.length === 0 && <p>No applications yet.</p>}
            {items.length > 0 && (
                <ul aria-label="Job applicants" className="workspace-panel divide-y">
                    {items.map(applicant => (
                        <li key={applicant.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 p-4">
                            <div className="flex min-w-0 flex-1 flex-col gap-1 break-words">
                                <span className="text-sm font-medium">{applicant.firstName} {applicant.lastName}</span>
                                <span className="text-sm text-muted-foreground">{applicant.email}</span>
                                {applicant.formSelfReported && <span className="text-xs text-muted-foreground">Earlier external submission · self-reported</span>}
                            </div>
                            <time className="text-xs tabular-nums text-muted-foreground" dateTime={applicant.appliedAt}>
                                {new Date(applicant.appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                            </time>
                            {applicant.hasAnswers && <ApplicantAnswers jobId={id} applicantId={applicant.id} viewerId={user?.id} />}
                        </li>
                    ))}
                </ul>
            )}
            {applicants.isFetchedAfterMount && applicants.hasNextPage && (
                <Button pending={applicants.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={applicants.isFetching}
                    onClick={() => void applicants.fetchNextPage()}>
                    Load more applicants
                </Button>
            )}
        </>
    );
}

function ApplicantAnswers({ jobId, applicantId, viewerId }: { jobId: number; applicantId: number; viewerId?: number }) {
    const [open, setOpen] = useState(false);
    const panel = "application-answers-" + applicantId;
    const answers = useQuery({
        queryKey: ["jobApplicantAnswers", viewerId, jobId, applicantId],
        queryFn: async ({ signal }) => (await api.get<ApplicationView>(`${jobApplicantsPath(jobId)}/${applicantId}/answers`, { signal })).data,
        enabled: open,
        retry: false,
        gcTime: 0,
    });
    return (
        <div className="w-full">
            <Button type="button" variant="outline" size="sm" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(value => !value)}>
                {open ? "Hide answers" : "View answers"}
            </Button>
            <div id={panel} hidden={!open} className="mt-3">
                {open && answers.isPending && <Loading label="Loading answers" />}
                {open && answers.isError && (
                    <Alert variant="destructive"><AlertDescription>{requestError(answers.error, "Could not load answers.")}</AlertDescription></Alert>
                )}
                {open && answers.isSuccess && answers.data.form && (
                    <AnswerForm definition={answers.data.form.definition} initialValues={answers.data.values} />
                )}
            </div>
        </div>
    );
}
