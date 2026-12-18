import Loading from "@/components/ui/loading";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { api } from "@/config/api";
import { requestError, type FormAnswer } from "@/routes/forms/api";
import {
    jobApplicationPath, listJobs, myApplicationPath, myApplicationsKey, myApplicationsPath, studentJobsPath,
    type ApplicationSubmission, type StudentApplication, type StudentApplicationHistory,
} from "./api";

function DateTime({ value }: { value: string }) {
    return <time dateTime={value}>{new Date(value).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>;
}

function ApplicationStatus({ application }: { application: StudentApplication }) {
    return <div className="flex flex-wrap gap-2">
        <Badge variant="secondary">Submitted</Badge>
        {application.updatePending && <Badge>Update available</Badge>}
        {!application.acceptsApplications && <Badge variant="outline">Applications closed</Badge>}
    </div>;
}

function UpdateLink({ application }: { application: StudentApplication }) {
    if (!application.updatePending) return null;
    return <Button variant="outline" size="sm" asChild>
        <Link to={jobApplicationPath(application.jobId)} state={{ applicationId: application.id }}
            aria-label={`Update application for ${application.title}`}>Update application</Link>
    </Button>;
}

function PageHeading({ children }: { children: ReactNode }) {
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => { heading.current?.focus(); }, []);
    return <h1 ref={heading} tabIndex={-1} className="break-words text-xl font-semibold">{children}</h1>;
}

export function MyApplicationsPage() {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const applications = useInfiniteQuery({
        queryKey: myApplicationsKey(user?.id),
        queryFn: ({ pageParam, signal }) => listJobs<StudentApplication>(myApplicationsPath, pageParam, signal),
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        enabled: user?.role === "user",
        retry: false,
        gcTime: 0,
    });
    const items = applications.data?.pages.flatMap(page => page.items) ?? [];

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <header className="page-intro">
                <PageHeading>My Applications</PageHeading>
                <p>Review your submissions and check for questions that need an update.</p>
            </header>
            {user && user.role !== "user" ? <p role="alert">My Applications is available to students.</p> : <>
                {applications.isPending && <Loading label="Loading applications" />}
                {applications.isError && <Alert variant="destructive">
                    <AlertDescription>{requestError(applications.error, "Could not load your applications.")}</AlertDescription>
                </Alert>}
                {applications.isSuccess && items.length === 0 && <Empty>
                    <EmptyHeader><EmptyTitle>No applications yet</EmptyTitle></EmptyHeader>
                    <Button variant="outline" asChild><Link to={studentJobsPath}>Browse jobs</Link></Button>
                </Empty>}
                {items.length > 0 && !applications.isRefetchError && <ul aria-label="Your applications" className="workspace-panel divide-y">
                    {items.map(application => (
                        <li key={application.id} className="flex flex-col items-start gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex min-w-0 flex-col gap-1 break-words">
                                <h2 className="font-medium">
                                    <Link className="text-link underline-offset-4 hover:underline" to={myApplicationPath(application.id)}>{application.title}</Link>
                                </h2>
                                <p className="text-sm text-muted-foreground">{application.company}</p>
                                <p className="text-sm text-muted-foreground">Recorded on <DateTime value={application.appliedAt} /></p>
                                <ApplicationStatus application={application} />
                            </div>
                            <UpdateLink application={application} />
                        </li>
                    ))}
                </ul>}
                {applications.hasNextPage && !applications.isRefetchError && (
                    <Button pending={applications.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={applications.isFetching}
                        onClick={() => void applications.fetchNextPage()}>
                        Load more applications
                    </Button>
                )}
            </>}
        </section>
    );
}

export function MyApplicationHistoryPage() {
    const id = Number(useParams().id);
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const available = Number.isSafeInteger(id) && id > 0 && (!user || user.role === "user");
    const history = useQuery({
        queryKey: [...myApplicationsKey(user?.id), id],
        queryFn: async ({ signal }) => (await api.get<StudentApplicationHistory>(myApplicationPath(id), { signal })).data,
        enabled: available && Boolean(user),
        retry: false,
        gcTime: 0,
    });
    const application = history.isSuccess ? history.data : undefined;

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <PageHeading>{application?.title ?? "Application history"}</PageHeading>
            <Button variant="ghost" size="sm" className="self-start" asChild>
                <Link to={myApplicationsPath}><ArrowLeft data-icon="inline-start" aria-hidden="true" />My Applications</Link>
            </Button>
            {!available && <p role="alert">Application unavailable.</p>}
            {available && history.isPending && <Loading label="Loading application history" />}
            {history.isError && <Alert variant="destructive">
                <AlertDescription>{requestError(history.error, "Could not load this application.")}</AlertDescription>
            </Alert>}
            {application && <>
                <p className="break-words text-muted-foreground">{application.company}</p>
                <div className="flex flex-wrap items-center gap-3">
                    <ApplicationStatus application={application} />
                    <UpdateLink application={application} />
                </div>
                <ApplicationTimeline application={application} />
            </>}
        </section>
    );
}

function ApplicationTimeline({ application }: { application: StudentApplicationHistory }) {
    const [latest] = application.submissions;
    const initial = application.submissions.find(entry => entry.kind === "initial");
    return <section className="flex flex-col gap-3" aria-labelledby="history-heading">
        <h2 id="history-heading" className="font-semibold">Application history</h2>
        <ol className="workspace-panel divide-y">
            {application.submissions.filter(entry => entry.kind !== "initial").map(entry => (
                <li key={entry.id} className="flex flex-col gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-medium">{entry.kind === "update" ? "Answers updated" : entry.definition ? "Retained answers" : "Earlier record"}</h3>
                        {latest?.id === entry.id && entry.definition && <Badge variant="secondary">Latest saved answers</Badge>}
                    </div>
                    {entry.submittedAt
                        ? <p className="text-sm text-muted-foreground"><DateTime value={entry.submittedAt} /></p>
                        : <p className="text-sm text-muted-foreground">
                            {entry.definition ? "The answer submission date and any earlier answer versions are unavailable."
                                : "Earlier answer versions are unavailable."}
                        </p>}
                    <SubmissionAnswers entry={entry} latest={latest?.id === entry.id} />
                </li>
            ))}
            <li className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-medium">Original receipt</h3>
                    {initial && latest?.id === initial.id && <Badge variant="secondary">Latest submission</Badge>}
                </div>
                <p className="text-sm text-muted-foreground">
                    {application.formSelfReported ? "Self-reported application recorded on " : "Application recorded on "}
                    <DateTime value={application.appliedAt} />.
                </p>
                {initial && <SubmissionAnswers entry={initial} latest={latest?.id === initial.id} />}
            </li>
        </ol>
    </section>;
}

function SubmissionAnswers({ entry, latest }: { entry: ApplicationSubmission; latest: boolean }) {
    const { definition, values } = entry;
    if (!definition) return <p className="text-sm text-muted-foreground">No answers were saved with this record.</p>;
    return <details className="rounded-md border p-3" open={latest}>
        <summary className="cursor-pointer text-sm font-medium">{definition.title} answers</summary>
        <dl className="mt-2 flex flex-col gap-3 text-sm">
            {definition.fields.map(field => {
                const value = values?.[field.id];
                return <div key={field.id}>
                    <dt className="break-words font-medium">{field.label}</dt>
                    <dd className="whitespace-pre-wrap break-words text-muted-foreground">
                        {field.type === "timestamptz" && typeof value === "string" ? <DateTime value={value} /> : answerLabel(value)}
                    </dd>
                </div>;
            })}
        </dl>
    </details>;
}

function answerLabel(value: FormAnswer | undefined) {
    if (value == null || value === "") return "No answer provided";
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return String(value);
}
