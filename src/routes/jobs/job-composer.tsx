import Loading from "@/components/ui/loading";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Eye, Save, Send, Users } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FieldDescription } from "@/components/ui/field";
import { api } from "@/config/api";
import { requestError, type PublishedForm } from "@/routes/forms/api";
import { FormPreview } from "@/routes/forms/form-preview";
import {
    adminJobPath, adminJobsKey, applicationFormsPath, audienceRolesKey, getAudienceRoles,
    jobApplicantsPath, jobDetailKey, manageJobsPath, previewCompanyIconPath, recipientLabel, useAudienceEstimate,
    type AdminJob, type ApplicationFormSelection, type JobAudience, type JobDraft,
} from "./api";
import { ApplicationFields } from "./application-fields";
import { AudienceEstimate, AudiencePicker, AudienceSummary } from "./audience-picker";
import { JobCard } from "./job-card";
import { JobApplicationPreview } from "./job-application";
import { PostEditor } from "./post-editor";

const composerLayout = "grid min-w-0 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1.8fr)_minmax(20rem,1fr)]";
const initialAudience: JobAudience = { verifiedUsers: false, roleIds: [] };

function toLocalDateTime(value?: string) {
    if (!value) return "";
    const date = new Date(value);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function draftDeadline(text: string, saved?: string) {
    if (text === toLocalDateTime(saved)) return saved;
    return text ? new Date(text).toISOString() : undefined;
}

function editableDraft(job: AdminJob): JobDraft {
    return {
        kind: job.kind,
        location: job.location,
        company: job.company,
        sourceDomain: job.sourceDomain || undefined,
        title: job.title,
        description: job.description,
        requirements: job.requirements,
        academicSource: job.academicSource,
        minimumCgpa: job.minimumCgpa,
        gradingScale: job.gradingScale,
        noActiveBacklogs: job.noActiveBacklogs,
        deadline: job.deadline,
        contact: job.contact,
        applicationInstructions: job.applicationInstructions,
        applicationFormId: job.applicationFormId,
        applicationFormVersion: job.applicationFormVersion,
    };
}

const emptyPost: AdminJob = {
    id: 0, revision: 0, applicationRevision: 0, recipientCount: 0, kind: "post",
    location: "", company: "", title: "", description: "", requirements: "", contact: "", applicationInstructions: "",
};

export function AdminJobComposerPage() {
    const { id } = useParams();
    const jobID = id === "new" ? 0 : Number(id);
    const location = useLocation();
    return (
        <PermissionGuard permission={permissions.publishJobs} admin>
            {Number.isSafeInteger(jobID) && (id === "new" || jobID > 0) ? <LoadComposer key={location.state?.composerKey ?? location.key} id={jobID} /> : (
                <section className="workspace-page"><h1>Job opportunity unavailable</h1><Link to={manageJobsPath}>Manage posts</Link></section>
            )}
        </PermissionGuard>
    );
}

function LoadComposer({ id }: { id: number }) {
    const job = useQuery({
        queryKey: jobDetailKey(id),
        enabled: id !== 0,
        queryFn: async ({ signal }) => (await api.get<AdminJob>(adminJobPath(id), { signal })).data,
        retry: false,
    });
    if (!id) return <JobComposer initialJob={emptyPost} />;
    if (job.data) return <JobComposer initialJob={job.data} />;

    return (
        <section className="workspace-page">
            <Link className="w-fit text-sm text-link hover:underline" to={manageJobsPath}>Manage posts</Link>
            {job.isPending && <Loading label="Loading job opportunity" />}
            {job.isError && <Alert variant="destructive"><AlertDescription>{requestError(job.error, "Could not load the job opportunity.")}</AlertDescription></Alert>}
        </section>
    );
}

function JobComposer({ initialJob }: { initialJob: AdminJob }) {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const location = useLocation();
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const [job, setJob] = useState(initialJob);
    const [draft, setDraft] = useState(() => editableDraft(initialJob));
    const [deadlineText, setDeadlineText] = useState(() => toLocalDateTime(initialJob.deadline));
    const [audience, setAudience] = useState(() => initialJob.audience ?? initialAudience);
    const [reviewing, setReviewing] = useState(false);
    const [saved, setSaved] = useState(false);
    const [editingApplication, setEditingApplication] = useState(false);
    const stepHeading = useRef<HTMLHeadingElement>(null);
    const shouldFocusHeading = useRef(false);
    const roles = useQuery({
        queryKey: audienceRolesKey,
        queryFn: ({ signal }) => getAudienceRoles(signal),
        retry: false,
    });
    const estimate = useAudienceEstimate(job.publishedAt ? initialAudience : audience);
    const hasAudience = audience.verifiedUsers || audience.roleIds.length > 0 || !!audience.savedIds?.length;
    const isJob = draft.kind === "job";
    const ready = draft.description.trim() && (!isJob || (draft.company.trim() && draft.title.trim()));
    const preview: JobDraft = {
        ...draft,
        academicSource: isJob && (draft.minimumCgpa != null || draft.noActiveBacklogs) ? draft.academicSource : undefined,
        minimumCgpa: isJob ? draft.minimumCgpa : undefined,
        gradingScale: isJob ? draft.gradingScale : undefined,
        noActiveBacklogs: isJob && draft.noActiveBacklogs || undefined,
        location: draft.location.trim(),
        company: isJob ? draft.company.trim() : "",
        sourceDomain: isJob ? draft.sourceDomain?.trim().toLowerCase() || undefined : undefined,
        title: isJob ? draft.title.trim() : "",
        description: draft.description.trim(),
        requirements: isJob ? draft.requirements.trim() : "",
        contact: isJob ? draft.contact.trim() : "",
        applicationInstructions: isJob ? draft.applicationInstructions.trim() : "",
        applicationFormId: isJob ? draft.applicationFormId : undefined,
        applicationFormVersion: isJob ? draft.applicationFormVersion : undefined,
        deadline: isJob ? draftDeadline(deadlineText, draft.deadline) : undefined,
    };

    useEffect(() => {
        if (shouldFocusHeading.current) {
            stepHeading.current?.focus();
            shouldFocusHeading.current = false;
        }
    }, [reviewing, job.publishedAt]);

    function acceptJob(next: AdminJob) {
        setJob(next);
        queryClient.setQueryData(jobDetailKey(next.id), next);
        void queryClient.invalidateQueries({ queryKey: adminJobsKey });
        void queryClient.invalidateQueries({ queryKey: ["home", manageJobsPath] });
    }

    const write = useMutation({
        mutationFn: async (publish: boolean) => {
            if (!job.id) {
                return (await api.post<AdminJob>(manageJobsPath, publish ? { ...preview, audience } : preview)).data;
            }
            const savedDraft = editableDraft(job);
            const changed = Object.keys(savedDraft).some(key => {
                const field = key as keyof JobDraft;
                return savedDraft[field] !== preview[field];
            });
            const current = changed ? (await api.put<AdminJob>(adminJobPath(job.id) + "/draft", {
                ...preview, sourceDomain: preview.sourceDomain ?? (savedDraft.sourceDomain ? "" : undefined), revision: job.revision,
            })).data : job;
            if (changed) acceptJob(current);
            if (!publish) return current;
            return (await api.put<AdminJob>(adminJobPath(current.id) + "/publication", {
                revision: current.revision, audience,
            })).data;
        },
        onSuccess: next => {
            if (next.publishedAt) shouldFocusHeading.current = true;
            acceptJob(next);
            setDraft(editableDraft(next));
            setDeadlineText(toLocalDateTime(next.deadline));
            setSaved(!next.publishedAt);
            if (!job.id) {
                // Preserve the current audience and editor state when the server assigns an ID.
                navigate(adminJobPath(next.id), { replace: true, state: { composerKey: location.key } });
            }
        },
    });

    const updateApplication = useMutation({
        mutationFn: async () => (await api.put<AdminJob>(adminJobPath(job.id) + "/application-details", {
            revision: job.applicationRevision,
            applicationInstructions: preview.applicationInstructions,
            applicationFormId: preview.applicationFormId,
            applicationFormVersion: preview.applicationFormVersion,
        })).data,
        onSuccess: next => {
            acceptJob(next);
            setDraft(editableDraft(next));
            setSaved(true);
        },
    });

    function updateDraft<K extends keyof JobDraft>(field: K, value: JobDraft[K]) {
        setDraft(current => ({ ...current, [field]: value }));
        setSaved(false);
    }

    function updateForm(selection: ApplicationFormSelection) {
        setDraft(current => ({ ...current, ...selection }));
        setSaved(false);
    }

    function changeStep(value: boolean) {
        write.reset();
        shouldFocusHeading.current = true;
        setReviewing(value);
    }

    function review(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (ready && hasAudience) {
            void estimate.refetch();
            changeStep(true);
        }
    }

    return (
        <section className="workspace-page">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <Link className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground" to={manageJobsPath}>
                        <ArrowLeft className="size-3.5" aria-hidden />Manage posts
                    </Link>
                    <div className="flex items-center gap-2.5">
                        <h1 tabIndex={-1} ref={stepHeading} className="text-xl font-semibold tracking-tight outline-none">
                            {job.publishedAt ? "Post published" : reviewing ? "Review post" : "Compose post"}
                        </h1>
                        <Badge variant="outline" className={job.publishedAt ? "text-success" : "text-muted-foreground"}>
                            {job.publishedAt ? "Published" : job.id ? "Draft" : "Unsaved"}
                        </Badge>
                    </div>
                </div>
                {!job.publishedAt && <ol aria-label="Publishing steps" className="flex items-center gap-3 text-xs font-medium">
                    {["Compose", "Review"].map((label, index) => {
                        const active = index === Number(reviewing);
                        return <li key={label} aria-current={active ? "step" : undefined}
                            className="flex items-center gap-2 text-muted-foreground aria-[current=step]:text-foreground">
                            {index === 1 && <span className="mr-1 h-px w-8 bg-border" />}
                            <span className={`grid size-6 place-items-center rounded-full motion-safe:transition-colors motion-safe:[transition-duration:120ms] motion-safe:ease-out ${active ? "bg-primary text-primary-foreground" : "bg-muted"}`}>
                                {reviewing && !index ? <Check aria-hidden className="size-3.5" /> : index + 1}
                            </span>{label}
                        </li>;
                    })}
                </ol>}
            </header>
            {write.isError && <Alert variant="destructive"><AlertDescription>{requestError(write.error, reviewing ? "Could not publish the post." : "Could not save the draft.")}</AlertDescription></Alert>}
            {job.publishedAt ? (
                <div key="published" className={`workspace-view-enter ${composerLayout}`}>
                    <JobCard job={job} iconPath={previewCompanyIconPath(job.sourceDomain)} action={<JobApplicationPreview deadline={job.deadline} />}>
                        <ApplicationPreview selection={job} />
                    </JobCard>
                    <div className="workspace-panel flex flex-col gap-4 p-5">
                        <h2 className="flex items-center gap-2 text-sm font-semibold"><Users className="size-4" aria-hidden />Delivery</h2>
                        <p role="status" className="text-sm">Delivered to {recipientLabel(job.recipientCount)}.</p>
                        <AudienceSummary snapshot={job.savedSnapshot} audience={job.audience ?? initialAudience} roles={roles.data ?? []} />
                        {job.kind === "job" && (
                            <>
                                <Button type="button" variant="outline" className="self-start" aria-expanded={editingApplication}
                                    aria-controls="published-application-details" disabled={updateApplication.isPending}
                                    onClick={() => {
                                        setEditingApplication(open => !open);
                                        setDraft(editableDraft(job));
                                        setSaved(false);
                                        updateApplication.reset();
                                    }}>
                                    {editingApplication ? "Close application editor" : "Edit application details"}
                                </Button>
                                <div id="published-application-details" hidden={!editingApplication}>
                                    {editingApplication && (
                                        <form className="workspace-view-enter flex min-w-0 flex-col gap-4 border-t pt-4" onSubmit={event => {
                                            event.preventDefault();
                                            if (!updateApplication.isPending) updateApplication.mutate();
                                        }}>
                                            <ApplicationFields details={draft} onFormChange={updateForm}
                                                onNotesChange={value => updateDraft("applicationInstructions", value)} />
                                            {updateApplication.isError && (
                                                <Alert variant="destructive"><AlertDescription>{requestError(updateApplication.error, "Could not save application details.")}</AlertDescription></Alert>
                                            )}
                                            <Button pending={updateApplication.isPending} pendingLabel="Saving…" type="submit" className="self-start" disabled={updateApplication.isPending}>
                                                Save application details
                                            </Button>
                                            {saved && <p role="status" className="text-sm text-muted-foreground">Application details saved.</p>}
                                        </form>
                                    )}
                                </div>
                            </>
                        )}
                        {job.kind === "job" && user?.permissions.includes(permissions.viewApplicants) && (
                            <Button variant="outline" asChild className="self-start">
                                <Link to={jobApplicantsPath(job.id)}>View applicants</Link>
                            </Button>
                        )}
                    </div>
                </div>
            ) : reviewing ? (
                <div key="review" className={`workspace-view-enter ${composerLayout}`}>
                    <JobCard job={preview} iconPath={previewCompanyIconPath(preview.sourceDomain)} action={<JobApplicationPreview deadline={preview.deadline} />}>
                        <ApplicationPreview selection={preview} />
                    </JobCard>
                    <section aria-label="Audience review" className="workspace-panel flex flex-col gap-4 p-5">
                        <h2 className="flex items-center gap-2 text-sm font-semibold"><Users className="size-4" aria-hidden />Audience</h2>
                        <AudienceSummary audience={audience} roles={roles.data ?? []} />
                        <AudienceEstimate estimate={estimate} />
                        <p className="text-sm text-muted-foreground">Delivery is calculated again at publication time.</p>
                        <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
                            <Button size="sm" type="button" variant="outline" disabled={write.isPending} onClick={() => changeStep(false)}>Back to editor</Button>
                            <Button pending={write.isPending} pendingLabel="Publishing…" size="sm" className="gap-1.5" type="button" disabled={write.isPending || estimate.isFetching || estimate.isError || !estimate.data}
                                onClick={() => write.mutate(true)}>
                                <Send data-icon="inline-start" aria-hidden="true" />Publish post
                            </Button>
                        </div>
                    </section>
                </div>
            ) : (
                <form className="workspace-view-enter flex min-w-0 flex-col gap-5 [&_:focus]:scroll-mb-32" onSubmit={review}>
                    <div className={composerLayout}>
                        <PostEditor draft={draft} deadlineText={deadlineText} onChange={updateDraft} onFormChange={updateForm}
                            onKindChange={kind => {
                                setDraft(current => ({ ...current, kind }));
                                setSaved(false);
                            }}
                            onDeadlineChange={value => { setDeadlineText(value); setSaved(false); }} />
                        <aside className="flex min-w-0 flex-col gap-4 rounded-xl border bg-card p-4 shadow-sm">
                            {roles.isPending && <Loading label="Loading audience roles" />}
                            {roles.isError && (
                                <Alert variant="destructive">
                                    <AlertDescription className="flex flex-wrap items-center gap-2">
                                        {requestError(roles.error, "Could not load audience roles.")}
                                        <Button type="button" size="sm" variant="outline" onClick={() => void roles.refetch()}>Retry roles</Button>
                                    </AlertDescription>
                                </Alert>
                            )}
                            <div className="flex min-w-0 flex-col gap-3">
                                <AudiencePicker audience={audience} roles={roles.data ?? []} onChange={setAudience} />
                                {hasAudience && <AudienceEstimate estimate={estimate} />}
                            </div>
                        </aside>
                    </div>
                    <footer className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t bg-background/95 py-3 backdrop-blur-sm">
                        {saved ? <p role="status" className="workspace-view-enter mr-auto text-sm text-success">Draft saved.</p>
                            : (!ready || !hasAudience) && <FieldDescription className="mr-auto text-xs">
                                {!ready ? (isJob ? "Add company, job title and description." : "Add post text.") : "Select an audience to preview."}
                            </FieldDescription>}
                        <div className="flex flex-wrap gap-2">
                            <Button pending={write.isPending} pendingLabel="Saving…" size="sm" className="gap-1.5 px-2 sm:px-3" type="button" variant="outline" disabled={write.isPending} onClick={() => write.mutate(false)}>
                                <Save aria-hidden className="size-4" />Save draft
                            </Button>
                            <Button size="sm" className="gap-1.5 px-2 sm:px-3" type="submit" disabled={write.isPending || !ready || !hasAudience}>
                                <Eye data-icon="inline-start" aria-hidden="true" />Preview and review
                            </Button>
                        </div>
                    </footer>
                </form>
            )}
        </section>
    );
}

function ApplicationPreview({ selection }: { selection: ApplicationFormSelection }) {
    const { applicationFormId: id, applicationFormVersion: version } = selection;
    const form = useQuery({
        queryKey: ["jobApplicationFormPreview", id, version],
        queryFn: async ({ signal }) => (await api.get<PublishedForm>(`${applicationFormsPath}/${id}/${version}`, { signal })).data,
        enabled: Boolean(id && version),
        retry: false,
    });
    if (!id || !version) return null;
    return (
        <details className="rounded-md border p-3">
            <summary className="cursor-pointer text-sm font-medium">Preview application form{form.data && " · " + form.data.definition.title}</summary>
            <div className="mt-4">
                {form.isPending && <Loading label="Loading application form" />}
                {form.isError && <Alert variant="destructive"><AlertDescription>{requestError(form.error, "Could not load the application form.")}</AlertDescription></Alert>}
                {form.data && <FormPreview key={id + ":" + version} definition={form.data.definition} />}
            </div>
        </details>
    );
}
