import Loading from "@/components/ui/loading";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { BriefcaseBusiness, ChevronDown, Search, Users } from "lucide-react";
import { useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import { AnswerForm } from "@/routes/forms/form-preview";
import { jobApplicantsPath, listApplicants, type ApplicationView } from "./api";

export function JobApplicantsPage() {
    const { id } = useParams();
    const jobID = Number(id);
    return (
        <PermissionGuard permission={permissions.viewApplicants} admin>
            <section className="workspace-page">
                {Number.isSafeInteger(jobID) && jobID > 0
                    ? <Applicants key={jobID} id={jobID} />
                    : <p>Job opportunity unavailable.</p>}
            </section>
        </PermissionGuard>
    );
}

function Applicants({ id }: { id: number }) {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const [search, setSearch] = useState("");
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

    const term = search.trim().toLowerCase();
    const visible = items.filter(person =>
        `${person.firstName} ${person.lastName} ${person.email}`.toLowerCase().includes(term));
    const partial = applicants.hasNextPage;

    return (
        <>
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-xl font-semibold tracking-tight">Applicants</h1>
                    {job && <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                        <BriefcaseBusiness className="size-4 shrink-0" aria-hidden />
                        <span className="break-words">{job.title} · {job.company}</span>
                    </p>}
                </div>
                {items.length > 0 && <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
                    <Input type="search" className="h-9 pl-9" aria-label="Search applicants"
                        placeholder={partial ? "Search loaded applicants" : "Search by name or email"}
                        value={search} onChange={event => setSearch(event.target.value)} />
                </div>}
            </header>
            {!applicants.isError && !ready && <Loading label="Loading applicants" />}
            {applicants.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(applicants.error, "Could not load applicants.")}</AlertDescription>
                </Alert>
            )}
            {ready && items.length === 0 && <div className="workspace-panel grid justify-items-center gap-2 py-9 text-sm">
                <Users aria-hidden className="size-5 text-muted-foreground" />
                <p>No applications yet.</p>
            </div>}
            {items.length > 0 && <section className="workspace-panel overflow-hidden">
                <div className="applicant-grid list-row border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                    <span role="status">{term ? `${visible.length} of ${items.length}` : items.length} {items.length === 1 ? "applicant" : "applicants"}{partial && " loaded"}</span>
                    <span className="hidden md:block">Applied</span>
                    <span className="hidden text-right md:block">Answers</span>
                </div>
                <ul aria-label="Job applicants" className="divide-y">
                    {visible.map(applicant => (
                        <li key={applicant.id} className="applicant-grid list-row grid-cols-[minmax(0,1fr)_auto] hover:bg-muted/30 motion-safe:transition-colors">
                            <div className="col-span-full flex min-w-0 items-center gap-2.5 md:col-span-1">
                                <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium uppercase">
                                    {applicant.firstName[0]}{applicant.lastName[0]}
                                </span>
                                <div className="min-w-0 break-words">
                                    <p className="text-sm font-medium">{applicant.firstName} {applicant.lastName}</p>
                                    <p className="text-xs text-muted-foreground">{applicant.email}</p>
                                    {applicant.formSelfReported && <p className="text-xs text-muted-foreground">Earlier external submission · self-reported</p>}
                                </div>
                            </div>
                            <time className="text-xs tabular-nums text-muted-foreground" dateTime={applicant.appliedAt}>
                                <span className="md:hidden">Applied </span>{new Date(applicant.appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                            </time>
                            {applicant.hasAnswers
                                ? <ApplicantAnswers jobId={id} applicantId={applicant.id} viewerId={user?.id} />
                                : <span className="text-right text-xs text-muted-foreground">No answers</span>}
                        </li>
                    ))}
                </ul>
                {!visible.length && <p className="p-5 text-center text-sm text-muted-foreground">
                    {partial ? "No matches in the loaded applicants." : "No matching applicants."}
                </p>}
            </section>}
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
        <>
            <Button type="button" variant="outline" size="sm" className="w-fit justify-self-end gap-1.5" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(value => !value)}>
                {open ? "Hide answers" : "View answers"}
                <ChevronDown aria-hidden className={`size-3.5 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} />
            </Button>
            <div id={panel} hidden={!open} className="workspace-view-enter col-span-full min-w-0 rounded-lg border bg-background p-3 sm:p-4">
                {open && answers.isPending && <Loading label="Loading answers" />}
                {open && answers.isError && (
                    <Alert variant="destructive"><AlertDescription>{requestError(answers.error, "Could not load answers.")}</AlertDescription></Alert>
                )}
                {open && answers.isSuccess && answers.data.form && (
                    <AnswerForm definition={answers.data.form.definition} initialValues={answers.data.values} />
                )}
            </div>
        </>
    );
}
