import Loading from "@/components/ui/loading";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { BriefcaseBusiness, ChevronRight, Search, Users } from "lucide-react";
import { Link, useOutlet, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { applicantAnswersPath, listApplicants } from "./api";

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
    const detail = useOutlet();
    const [query, setQuery] = useState("");
    const selected = useRef<number | null>(null);
    useEffect(() => {
        const timer = window.setTimeout(() => setQuery(search.trim()), 250);
        return () => window.clearTimeout(timer);
    }, [search]);

    // Keep the current results while reviewing an applicant. Direct answer links skip the list.
    const applicants = useInfiniteQuery({
        queryKey: ["jobApplicants", user?.accountType, user?.id, id, query],
        queryFn: ({ pageParam, signal }) => listApplicants(id, pageParam, signal, query),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        retry: false,
        enabled: !detail,
        staleTime: Infinity,
        gcTime: 0,
    });
    const ready = applicants.isSuccess && search.trim() === query;
    useEffect(() => {
        if (detail || !ready || !selected.current) return;
        const frame = requestAnimationFrame(() => {
            document.getElementById("applicant-" + selected.current)?.focus();
            selected.current = null;
        });
        return () => cancelAnimationFrame(frame);
    }, [detail, ready]);

    if (detail) return detail;
    const job = applicants.data?.pages[0];
    const items = ready ? applicants.data.pages.flatMap(page => page.items) : [];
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
                <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted-foreground" aria-hidden />
                    <Input type="search" className="h-9 pl-9" aria-label="Search applicants"
                        placeholder="Search by name or email"
                        value={search} onChange={event => setSearch(event.target.value)} />
                </div>
            </header>
            {!applicants.isError && !ready && <Loading label="Loading applicants" />}
            {applicants.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(applicants.error, "Could not load applicants.")}</AlertDescription>
                </Alert>
            )}
            {ready && items.length === 0 && <div className="workspace-panel grid justify-items-center gap-2 py-9 text-sm">
                <Users aria-hidden className="size-5 text-muted-foreground" />
                <p>{query ? "No matching applicants." : "No applications yet."}</p>
            </div>}
            {items.length > 0 && <section className="workspace-panel overflow-hidden">
                <div className="applicant-grid list-row border-b bg-muted/40 text-xs font-medium text-muted-foreground">
                    <span role="status">{items.length} {items.length === 1 ? "applicant" : "applicants"}{partial && " loaded"}</span>
                    <span className="hidden md:block">Applied</span>
                    <span className="hidden text-right md:block">Answers</span>
                </div>
                <ul aria-label="Job applicants" className="divide-y">
                    {items.map(applicant => (
                        <li key={applicant.id} className="applicant-grid list-row hover:bg-muted/30 motion-safe:transition-colors">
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
                                ? <Button asChild variant="outline" size="sm" className="w-fit justify-self-end gap-1.5">
                                    <Link id={"applicant-" + applicant.id} to={applicantAnswersPath(id, applicant.id)}
                                        onClick={() => { selected.current = applicant.id; }}>
                                        View answers <ChevronRight aria-hidden className="size-3.5" />
                                    </Link>
                                </Button>
                                : <span className="text-right text-xs text-muted-foreground">No answers</span>}
                        </li>
                    ))}
                </ul>
            </section>}
            {ready && partial && (
                <Button pending={applicants.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={applicants.isFetching}
                    onClick={() => void applicants.fetchNextPage()}>
                    Load more applicants
                </Button>
            )}
        </>
    );
}
