import Loading from "@/components/ui/loading";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, BriefcaseBusiness, CircleCheck, Eye, FileText, Pencil, Plus, Save, Send } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { api } from "@/config/api";
import { adminFormsPath, getAdminForm, isDraftConflict, requestError } from "./api";
import type { AdminForm, FieldType, FormDefinition, FormField, FormSummary } from "./api";
import { FormPreview } from "./form-preview";
import { BuilderWorkspace } from "./builder-workspace";
import { DirectoryItems, DirectoryNoResults, DirectoryToolbar } from "./directory";
import { initialDirectoryControls } from "./directory-controls";

const publicationStatuses = [
    { value: "draft", label: "Draft" },
    { value: "live", label: "Live" },
    { value: "live_with_draft", label: "Live with draft" },
];

export function AdminFormsPage() {
    return <PermissionGuard permission={permissions.manageForms}><AdminFormsList /></PermissionGuard>;
}

function AdminFormsList() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const forms = useQuery({
        queryKey: ["adminForms"],
        queryFn: async () => (await api.get<FormSummary[]>(adminFormsPath)).data,
        retry: false,
    });
    const create = useMutation({
        mutationFn: async (jobApplication: boolean) => (await api.post<AdminForm>(adminFormsPath, jobApplication ? { jobApplication } : {})).data,
        onSuccess: form => {
            queryClient.invalidateQueries({ queryKey: ["adminForms"] });
            navigate(adminFormsPath + "/" + form.id);
        },
    });

    const [controls, setControls] = useState(initialDirectoryControls);
    const query = controls.query.trim().toLowerCase();
    const items = forms.data?.map(form => {
        const status = form.publishedVersion > 0 ? (form.hasDraft ? "live_with_draft" : "live") : "draft";
        return { form, status };
    }).filter(({ form, status }) => form.title.toLowerCase().includes(query) &&
        (controls.status === "all" || controls.status === status)) ?? [];

    return (
        <section className="workspace-page forms-directory">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-xl font-semibold tracking-tight">Manage forms</h1>
                    <p className="mt-1 text-sm text-muted-foreground">Create student forms and job applications, then publish a version when it’s ready.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button pending={create.isPending && create.variables} pendingLabel="Creating…" type="button" size="sm" variant="outline" className="gap-1.5 px-2 sm:px-3" disabled={create.isPending} onClick={() => create.mutate(true)}>
                        <BriefcaseBusiness data-icon="inline-start" aria-hidden />New job application form
                    </Button>
                    <Button pending={create.isPending && !create.variables} pendingLabel="Creating…" type="button" size="sm" className="gap-1.5 px-2 sm:px-3" disabled={create.isPending} onClick={() => create.mutate(false)}>
                        <Plus data-icon="inline-start" aria-hidden="true" /> New form
                    </Button>
                </div>
            </header>
            <DirectoryToolbar controls={controls} onChange={setControls} options={publicationStatuses} searchLabel="Search forms"
                count={forms.data ? items.length + (items.length === 1 ? " form" : " forms") : undefined} />
            <div className="grid min-w-0 gap-4">
                {forms.isPending && <Loading label="Loading forms" />}
                {forms.isError && <Alert variant="destructive"><AlertDescription>Could not load forms.</AlertDescription></Alert>}
                {create.isError && <Alert variant="destructive"><AlertDescription>{requestError(create.error, "Could not create form.")}</AlertDescription></Alert>}
                {forms.data?.length === 0 && (
                    <Empty className="mx-auto max-w-sm">
                        <EmptyHeader>
                            <EmptyMedia variant="icon"><FileText aria-hidden="true" /></EmptyMedia>
                            <EmptyTitle>No forms yet</EmptyTitle>
                            <EmptyDescription>Create a form to start drafting.</EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                )}
                {!!forms.data?.length && items.length === 0 && (
                    <DirectoryNoResults onReset={() => setControls({ ...controls, query: "", status: "all" })} />
                )}
                {items.length > 0 && <div key={controls.view + controls.status} className="workspace-view-enter min-w-0">
                    <DirectoryItems view={controls.view} items={items.map(({ form, status }) => ({
                        href: adminFormsPath + "/" + form.id,
                        title: form.title || "Untitled form",
                        subtitle: form.jobApplication ? "Job application" : "Student form",
                        icon: form.jobApplication ? BriefcaseBusiness : FileText,
                        status: <Badge variant="outline" className={status === "draft" ? "gap-1.5 text-muted-foreground" : "gap-1.5 text-success"}>
                            {status === "draft" ? <span className="size-1.5 rounded-full bg-current" /> : <CircleCheck className="size-3.5" aria-hidden />}
                            {publicationStatuses.find(option => option.value === status)?.label}
                        </Badge>,
                        version: form.publishedVersion || undefined,
                        action: form.hasDraft ? "Edit" : "View",
                    }))} />
                </div>}
            </div>
        </section>
    );
}

export function FormEditorPage() {
    const { id = "" } = useParams();
    return <PermissionGuard permission={permissions.manageForms}><LoadEditor key={id} id={id} /></PermissionGuard>;
}

function LoadEditor({ id }: { id: string }) {
    const form = useQuery({
        queryKey: ["adminForm", id],
        queryFn: () => getAdminForm(id),
        retry: false,
        refetchOnWindowFocus: false,
    });
    if (form.isPending) return <Loading label="Loading form" />;
    if (form.isError) return <p className="px-6 py-8" role="alert">{requestError(form.error, "Could not load form.")}</p>;
    return <FormEditor initialForm={form.data} />;
}

type Action = "save" | "publish" | "edit";

function FormEditor({ initialForm }: { initialForm: AdminForm }) {
    const [saved, setSaved] = useState(initialForm);
    const [draft, setDraft] = useState(initialForm.draft);
    const [conflict, setConflict] = useState(false);
    const [latest, setLatest] = useState<AdminForm | null>(null);
    const [notice, setNotice] = useState("");
    const [selectedID, setSelectedID] = useState<string | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const queryClient = useQueryClient();
    const dirty = JSON.stringify(draft) !== JSON.stringify(saved.draft);
    const path = adminFormsPath + "/" + saved.id;

    function applySnapshot(form: AdminForm) {
        setSaved(form);
        setDraft(form.draft);
        setSelectedID(id => form.draft?.fields.some(field => field.id === id) ? id : null);
        setConflict(false);
        setLatest(null);
        queryClient.setQueryData(["adminForm", String(form.id)], form);
    }

    const change = useMutation({
        mutationFn: async (action: Action) => {
            const revision = saved.revision;
            if (action === "save") {
                const response = await api.put<{ revision: number; draft: FormDefinition }>(path + "/draft", { revision, draft });
                return { ...saved, ...response.data };
            }
            const response = await api.post<AdminForm>(path + (action === "publish" ? "/versions" : "/drafts"), { revision });
            return response.data;
        },
        onSuccess: (form, action) => {
            applySnapshot(form);
            if (action === "edit") setPreviewing(false);
            setNotice(action === "publish" ? "Published version " + form.publishedVersion + "." : "Draft saved.");
            queryClient.invalidateQueries({ queryKey: ["adminForms"] });
            if (action === "publish") queryClient.invalidateQueries({ queryKey: ["publishedForms"] });
        },
        onError: error => {
            setNotice("");
            if (isDraftConflict(error)) setConflict(true);
        },
    });

    const loadLatest = useMutation({
        mutationFn: () => getAdminForm(String(saved.id)),
        onSuccess: form => setLatest(form),
    });

    function updateFields(changeFields: (fields: FormField[]) => FormField[]) {
        setDraft(current => current && { ...current, fields: changeFields(current.fields) });
        setNotice("");
    }

    function updateField(id: string, patch: Partial<FormField>) {
        updateFields(fields => fields.map(field => field.id === id ? { ...field, ...patch } : field));
    }

    function moveField(index: number, offset: number) {
        updateFields(fields => {
            const next = [...fields];
            const target = index + offset;
            if (target >= 0 && target < next.length) {
                [next[index], next[target]] = [next[target], next[index]];
            }
            return next;
        });
    }

    function addField(label: string, type: FieldType) {
        const id = crypto.randomUUID();
        updateFields(fields => [...fields, { id, label, type, required: false }]);
        setSelectedID(id);
    }

    const current = draft ?? saved.published;
    const latestDefinition = latest?.draft ?? latest?.published;
    const showingPreview = previewing || !draft;
    return (
        <section className="workspace-page form-editor-page">
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0 flex-auto">
                    <Link className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground" to={adminFormsPath}>
                        <ArrowLeft className="size-3.5" aria-hidden />Manage forms
                    </Link>
                    <h1 className="break-words text-xl font-semibold tracking-tight">{current?.title || "Untitled form"}</h1>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {saved.jobApplication && <Badge variant="secondary">Job application form</Badge>}
                        {draft && <Badge variant="outline">Draft</Badge>}
                        {saved.publishedVersion > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-medium text-success">
                                <CircleCheck className="h-3 w-3" /> Live v{saved.publishedVersion}
                            </span>
                        )}
                        {draft && <span>{dirty ? "Unsaved changes" : "Revision " + saved.revision}</span>}
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {draft ? (
                        <>
                            <Button size="sm" className="gap-1.5 px-2 aria-pressed:bg-muted sm:px-3" variant="ghost" onClick={() => setPreviewing(!previewing)} aria-pressed={previewing}>
                                {previewing ? <Pencil className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
                                {previewing ? "Back to editor" : "Preview"}
                            </Button>
                            <Button pending={change.isPending && change.variables === "save"} pendingLabel="Saving…" size="sm" className="gap-1.5 px-2 sm:px-3" variant="outline" disabled={!dirty || change.isPending || conflict}
                                onClick={() => change.mutate("save")}>
                                <Save className="hidden size-4 sm:block" aria-hidden />
                                Save draft
                            </Button>
                            <Button pending={change.isPending && change.variables === "publish"} pendingLabel="Publishing…" size="sm" className="gap-1.5 px-2 sm:px-3" disabled={dirty || !draft.fields.length || change.isPending || conflict}
                                onClick={() => change.mutate("publish")}>
                                <Send aria-hidden className="hidden size-4 sm:block" />
                                Publish
                            </Button>
                        </>
                    ) : (
                        <Button pending={change.isPending && change.variables === "edit"} pendingLabel="Creating…" size="sm" className="gap-2" disabled={change.isPending || conflict} onClick={() => change.mutate("edit")}>
                            <Pencil className="size-4" aria-hidden /> Edit published form
                        </Button>
                    )}
                </div>
            </header>
            {notice && (
                <p role="status" className="workspace-view-enter flex items-center gap-2 text-sm text-success">
                    <CircleCheck className="h-4 w-4 text-muted-foreground" /> {notice}
                </p>
            )}
            {change.isError && !conflict && (
                <Alert variant="destructive" className="w-auto"><AlertDescription>{requestError(change.error, "Could not update the form.")}</AlertDescription></Alert>
            )}
            {conflict && (
                <Alert variant="destructive" className="w-auto">
                    <AlertTitle>Another admin changed this form</AlertTitle>
                    <AlertDescription className="space-y-3">
                        <p>Your unsaved edits are still in the editor. Review the latest draft before replacing them.</p>
                        <Button pending={loadLatest.isPending} size="sm" variant="outline" disabled={loadLatest.isPending} onClick={() => loadLatest.mutate()}>
                            View latest version
                        </Button>
                        {loadLatest.isError && <p>Could not load the latest version.</p>}
                        {latest && (
                            <div className="space-y-3">
                                <details className="rounded-lg border p-3">
                                    <summary className="cursor-pointer">Latest content, revision {latest.revision}</summary>
                                    {latestDefinition && <div className="mt-4"><FormPreview key={latest.revision} definition={latestDefinition} /></div>}
                                </details>
                                <Button size="sm" variant="outline" onClick={() => {
                                    applySnapshot(latest);
                                    setNotice("");
                                    change.reset();
                                }}>
                                    Replace editor with latest version
                                </Button>
                            </div>
                        )}
                    </AlertDescription>
                </Alert>
            )}
            {showingPreview && current && (
                <div key="preview" className="workspace-view-enter mx-auto flex w-full min-w-0 max-w-2xl flex-col gap-5 rounded-xl border bg-card p-4 shadow-sm sm:p-6">
                    <div className="flex items-center gap-2 border-b pb-3 text-xs font-medium text-muted-foreground">
                        <Eye className="h-4 w-4" /> {draft ? "Preview · Answers aren’t saved" : "Published form"}
                    </div>
                    <FormPreview key={JSON.stringify(current)} definition={current} allowValidation={!!draft} />
                </div>
            )}
            {!showingPreview && draft && (
                <div key="editor" className="workspace-view-enter min-w-0">
                    <BuilderWorkspace draft={draft} formID={saved.id} jobApplication={saved.jobApplication} selectedID={selectedID} disabled={change.isPending}
                        onSelect={setSelectedID}
                        onDetails={details => { setDraft({ ...draft, ...details }); setNotice(""); }}
                        onAdd={addField} onUpdate={updateField} onMove={moveField}
                        onRemove={id => {
                            updateFields(fields => fields.filter(field => field.id !== id));
                            setSelectedID(null);
                        }} />
                </div>
            )}
        </section>
    );
}
