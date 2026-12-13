import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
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

export function AdminJobComposerPage() {
    const { id } = useParams();
    const jobID = Number(id);
    return (
        <PermissionGuard permission={permissions.publishJobs} admin>
            {Number.isSafeInteger(jobID) && jobID > 0 ? <LoadComposer key={jobID} id={jobID} /> : (
                <section className="workspace-page"><h1>Job opportunity unavailable</h1><Link to={manageJobsPath}>Manage jobs</Link></section>
            )}
        </PermissionGuard>
    );
}

function LoadComposer({ id }: { id: number }) {
    const job = useQuery({
        queryKey: jobDetailKey(id),
        queryFn: async ({ signal }) => (await api.get<AdminJob>(adminJobPath(id), { signal })).data,
        retry: false,
    });
    if (job.data) return <JobComposer initialJob={job.data} />;

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <Link className="w-fit text-sm text-link hover:underline" to={manageJobsPath}>Manage jobs</Link>
            {job.isPending && <p role="status">Loading job opportunity…</p>}
            {job.isError && <Alert variant="destructive"><AlertDescription>{requestError(job.error, "Could not load the job opportunity.")}</AlertDescription></Alert>}
        </section>
    );
}

function JobComposer({ initialJob }: { initialJob: AdminJob }) {
    const queryClient = useQueryClient();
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
    }

    const write = useMutation({
        mutationFn: async (publish: boolean) => {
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
        <section className="workspace-page mx-auto max-w-3xl">
            <Button size="sm" variant="ghost" asChild className="self-start">
                <Link to={manageJobsPath}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Manage jobs</Link>
            </Button>
            <header className="flex flex-col gap-2">
                <Badge variant={job.publishedAt ? "default" : "secondary"} className="self-start">{job.publishedAt ? "Published" : "Draft"}</Badge>
                <h1 tabIndex={-1} ref={stepHeading} className="text-2xl font-semibold tracking-tight outline-none">
                    {job.publishedAt ? "Post published" : reviewing ? "Review post" : "Compose post"}
                </h1>
            </header>
            {write.isError && <Alert variant="destructive"><AlertDescription>{requestError(write.error, reviewing ? "Could not publish the post." : "Could not save the draft.")}</AlertDescription></Alert>}
            {job.publishedAt ? (
                <>
                    <p role="status" className="text-sm font-medium">Delivered to {recipientLabel(job.recipientCount)}.</p>
                    <AudienceSummary snapshot={job.savedSnapshot} audience={job.audience ?? initialAudience} roles={roles.data ?? []} />
                    <JobCard job={job} iconPath={previewCompanyIconPath(job.sourceDomain)} action={<JobApplicationPreview deadline={job.deadline} />}>
                        <ApplicationPreview selection={job} />
                    </JobCard>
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
                                    <form className="flex flex-col gap-4 rounded-lg border p-4" onSubmit={event => {
                                        event.preventDefault();
                                        if (!updateApplication.isPending) updateApplication.mutate();
                                    }}>
                                        <ApplicationFields details={draft} onFormChange={updateForm}
                                            onNotesChange={value => updateDraft("applicationInstructions", value)} />
                                        {updateApplication.isError && (
                                            <Alert variant="destructive"><AlertDescription>{requestError(updateApplication.error, "Could not save application details.")}</AlertDescription></Alert>
                                        )}
                                        <Button type="submit" className="self-start" disabled={updateApplication.isPending}>
                                            {updateApplication.isPending ? "Saving…" : "Save application details"}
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
                </>
            ) : reviewing ? (
                <div className="flex flex-col gap-5">
                    <JobCard job={preview} iconPath={previewCompanyIconPath(preview.sourceDomain)} action={<JobApplicationPreview deadline={preview.deadline} />}>
                        <ApplicationPreview selection={preview} />
                    </JobCard>
                    <section aria-label="Audience review" className="flex flex-col gap-3 rounded-lg border p-4">
                        <h2 className="text-sm font-semibold">Audience</h2>
                        <AudienceSummary audience={audience} roles={roles.data ?? []} />
                        <AudienceEstimate estimate={estimate} />
                        <p className="text-sm text-muted-foreground">Delivery is calculated again at publication time.</p>
                    </section>
                    <div className="flex flex-wrap justify-between gap-3">
                        <Button type="button" variant="outline" disabled={write.isPending} onClick={() => changeStep(false)}>Back to editor</Button>
                        <Button type="button" disabled={write.isPending || estimate.isFetching || estimate.isError || !estimate.data}
                            onClick={() => write.mutate(true)}>
                            <Send data-icon="inline-start" aria-hidden="true" />{write.isPending ? "Publishing…" : "Publish post"}
                        </Button>
                    </div>
                </div>
            ) : (
                <form className="flex min-w-0 flex-col gap-6" onSubmit={review}>
                    <PostEditor draft={draft} deadlineText={deadlineText} onChange={updateDraft} onFormChange={updateForm}
                        onKindChange={kind => {
                            setDraft(current => ({ ...current, kind }));
                            setSaved(false);
                        }}
                        onDeadlineChange={value => { setDeadlineText(value); setSaved(false); }} />
                    {roles.isPending && <p role="status">Loading audience roles…</p>}
                    {roles.isError && (
                        <Alert variant="destructive">
                            <AlertDescription className="flex flex-wrap items-center gap-2">
                                {requestError(roles.error, "Could not load audience roles.")}
                                <Button type="button" size="sm" variant="outline" onClick={() => void roles.refetch()}>Retry roles</Button>
                            </AlertDescription>
                        </Alert>
                    )}
                    <div className="flex flex-col gap-3 rounded-lg border p-4">
                        <AudiencePicker audience={audience} roles={roles.data ?? []} onChange={setAudience} />
                        {hasAudience && <AudienceEstimate estimate={estimate} />}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Button type="button" variant="outline" disabled={write.isPending} onClick={() => write.mutate(false)}>
                            {write.isPending ? "Saving…" : "Save draft"}
                        </Button>
                        <Button type="submit" disabled={write.isPending || !ready || !hasAudience}>
                            <Eye data-icon="inline-start" aria-hidden="true" />Preview and review
                        </Button>
                    </div>
                    {(!ready || !hasAudience) && <FieldDescription>{isJob ? "Enter a company, job title, and description, and select an audience to preview." : "Write your post and select an audience to preview."}</FieldDescription>}
                    {saved && <p role="status" className="text-sm text-muted-foreground">Draft saved.</p>}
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
                {form.isPending && <p role="status">Loading application form…</p>}
                {form.isError && <Alert variant="destructive"><AlertDescription>{requestError(form.error, "Could not load the application form.")}</AlertDescription></Alert>}
                {form.data && <FormPreview key={id + ":" + version} definition={form.data.definition} />}
            </div>
        </details>
    );
}
