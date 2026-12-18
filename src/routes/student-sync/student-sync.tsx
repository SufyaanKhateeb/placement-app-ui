import Loading from "@/components/ui/loading";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { api, isApiError } from "@/config/api";

export const studentSyncPath = "/admin/student-sync";

type Run = {
    trigger: "manual" | "scheduled";
    status: "succeeded" | "partial" | "failed";
    startedAt: string;
    finishedAt: string;
    updated: number;
    unchanged: number;
    rejected: number;
    failure?: string;
    issues: { row: number; code: string }[];
};

type Source = {
    id: string;
    intervalMinutes: number;
    running: boolean;
    latest: Run | null;
};

const statusLabels: Record<Run["status"], string> = {
    succeeded: "Succeeded",
    partial: "Completed with rejections",
    failed: "Failed",
};

const problemLabels: Record<string, string> = {
    connector_unavailable: "Could not read from the connector.",
    invalid_snapshot: "The connector returned an invalid version 1 snapshot.",
    storage_failure: "The academic records could not be saved.",
    invalid_record: "Invalid record or field type",
    invalid_student_id: "Missing or invalid student ID",
    invalid_email: "Invalid email",
    invalid_cgpa: "CGPA and its scale must form a valid pair",
    invalid_backlog_count: "Active backlog count must be zero or greater",
    duplicate_student_id: "Duplicate student ID in the snapshot",
    missing_match_email: "An email is required for the first match",
    unmatched_account: "No account with a verified matching email",
    ambiguous_account: "More than one student or account matches",
    conflicting_link: "Conflicts with a previously matched account",
};

export function StudentSyncPage() {
    return (
        <PermissionGuard admin permission={permissions.syncStudents}>
            <StudentSync />
        </PermissionGuard>
    );
}

function StudentSync() {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const queryKey = ["studentSync", user?.id] as const;
    const sources = useQuery({
        queryKey,
        queryFn: async ({ signal }) => (await api.get<Source[]>(studentSyncPath, { signal })).data,
        refetchInterval: 5_000,
        retry: false,
        gcTime: 0,
    });

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <header className="page-intro"><h1>Student data sync</h1><p>Check the latest sync for each source before starting a new run.</p></header>
            {sources.isPending && <Loading label="Loading student data sources" />}
            {sources.isError && (
                <Alert variant="destructive">
                    <AlertDescription className="flex flex-wrap items-center gap-2">
                        Could not load student data sources.
                        <Button size="sm" variant="outline" disabled={sources.isFetching}
                            onClick={() => void sources.refetch()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            )}
            {sources.data?.length === 0 && <Empty><EmptyHeader><EmptyTitle>No student data sources configured</EmptyTitle></EmptyHeader></Empty>}
            {sources.data?.map(source => <SourcePanel key={source.id} source={source} queryKey={queryKey} />)}
        </section>
    );
}

function SourcePanel({ source, queryKey }: { source: Source; queryKey: readonly unknown[] }) {
    const queryClient = useQueryClient();
    const sync = useMutation({
        mutationFn: () => api.post<Run>(studentSyncPath + "/" + encodeURIComponent(source.id), {}),
        onSettled: () => queryClient.invalidateQueries({ queryKey }),
    });
    const running = source.running || sync.isPending;
    const conflict = isApiError(sync.error) && sync.error.response.status === 409;
    const run = source.latest;

    return (
        <section className="workspace-panel flex flex-col gap-4 p-4 sm:p-5" aria-label={source.id}>
            <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="break-words font-semibold">{source.id}</h2>
                    <p className="text-sm text-muted-foreground">
                        {source.intervalMinutes ? `Scheduled every ${source.intervalMinutes} min` : "Manual sync only"}
                    </p>
                </div>
                <Button pending={running} pendingLabel="Syncing…" type="button" size="sm" disabled={running} onClick={() => sync.mutate()}>
                    <RefreshCw data-icon="inline-start" aria-hidden="true" />
                    Sync now
                </Button>
            </header>
            <div className="flex flex-col gap-3" aria-live="polite">
                {running && <p role="status" className="sr-only">Sync in progress.</p>}
                {sync.isError && (
                    <Alert variant="destructive"><AlertDescription>
                        {conflict ? "A sync was already running for this source." : "Could not finish the sync. Check the latest run before retrying."}
                    </AlertDescription></Alert>
                )}
                {run ? (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-medium">Latest run</h3>
                            <Badge variant={run.status === "failed" ? "destructive" : "secondary"}>{statusLabels[run.status]}</Badge>
                            <p className="text-sm text-muted-foreground">
                                {run.trigger === "manual" ? "Manual" : "Scheduled"} · <time dateTime={run.finishedAt}>
                                    {new Date(run.finishedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                                </time>
                            </p>
                        </div>
                        <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
                            <Count label="Updated" count={run.updated} />
                            <Count label="Unchanged" count={run.unchanged} />
                            <Count label="Rejected" count={run.rejected} />
                        </dl>
                        {run.failure && <Alert variant="destructive"><AlertDescription>
                            {problemLabels[run.failure] ?? "The sync failed."}
                        </AlertDescription></Alert>}
                    </>
                ) : <p className="text-sm text-muted-foreground">No runs yet.</p>}
            </div>
            {run && run.issues.length > 0 && (
                <details className="text-sm">
                    <summary className="w-fit cursor-pointer font-medium">Rejected records</summary>
                    <ul className="mt-2 flex flex-col gap-1">
                        {run.issues.map(issue => <li key={issue.row}>Row {issue.row} — {problemLabels[issue.code] ?? "Record rejected"}</li>)}
                    </ul>
                    {run.rejected > run.issues.length && <p className="mt-2 text-muted-foreground">
                        Showing {run.issues.length} of {run.rejected} rejections.
                    </p>}
                </details>
            )}
        </section>
    );
}

function Count({ label, count }: { label: string; count: number }) {
    return <div><dt className="text-muted-foreground">{label}</dt><dd className="font-medium tabular-nums">{count}</dd></div>;
}
