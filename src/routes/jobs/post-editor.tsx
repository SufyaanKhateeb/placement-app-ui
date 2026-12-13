import { useQuery } from "@tanstack/react-query";
import { api } from "@/config/api";
import { manageJobsPath } from "./api";
import { MapPin, Smile } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ApplicationFormSelection, JobDraft, PostKind } from "./api";
import { ApplicationFields } from "./application-fields";

const emojiChoices = [
    { symbol: "📢", label: "Announcement" },
    { symbol: "🎓", label: "Graduation cap" },
    { symbol: "💼", label: "Briefcase" },
    { symbol: "📅", label: "Calendar" },
    { symbol: "✨", label: "Sparkles" },
    { symbol: "✅", label: "Check mark" },
];

export function PostEditor({ draft, deadlineText, onChange, onFormChange, onKindChange, onDeadlineChange }: {
    draft: JobDraft;
    deadlineText: string;
    onChange: <K extends keyof JobDraft>(field: K, value: JobDraft[K]) => void;
    onFormChange: (selection: ApplicationFormSelection) => void;
    onKindChange: (kind: PostKind) => void;
    onDeadlineChange: (value: string) => void;
}) {
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [locationOpen, setLocationOpen] = useState(Boolean(draft.location));
    const editor = useRef<HTMLTextAreaElement>(null);
    const isJob = draft.kind === "job";
    const sources = useQuery({
        queryKey: ["academicSources"],
        queryFn: async ({ signal }) => (await api.get<string[]>(manageJobsPath + "/academic-sources", { signal })).data,
        enabled: isJob,
        retry: false,
    });
    const length = [...draft.description].length;

    function addEmoji(symbol: string) {
        const input = editor.current;
        if (!input) return;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const next = draft.description.slice(0, start) + symbol + draft.description.slice(end);
        if ([...next].length > 10_000) return;
        onChange("description", next);
        setEmojiOpen(false);
        requestAnimationFrame(() => {
            input.focus();
            input.setSelectionRange(start + symbol.length, start + symbol.length);
        });
    }

    return (
        <FieldGroup className="gap-5">
            <div role="group" aria-label="Post template" className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={!isJob ? "secondary" : "outline"} aria-pressed={!isJob}
                    onClick={() => onKindChange("post")}>Blank post</Button>
                <Button type="button" size="sm" variant={isJob ? "secondary" : "outline"} aria-pressed={isJob}
                    onClick={() => onKindChange("job")}>Job opportunity</Button>
            </div>
            <div className="flex min-w-0 flex-col rounded-lg border bg-card p-4 sm:p-5">
                <Field>
                    <FieldLabel htmlFor="post-text">{isJob ? "About the role" : "Post text"}</FieldLabel>
                    <Textarea ref={editor} id="post-text" rows={6} required maxLength={10_000} value={draft.description}
                        aria-describedby="post-length" placeholder={isJob ? "Describe the opportunity…" : "Share an update with students…"}
                        onChange={event => onChange("description", event.target.value)} />
                </Field>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <Button type="button" size="sm" variant="ghost" aria-expanded={emojiOpen} aria-controls="post-emoji-options"
                            onClick={() => setEmojiOpen(value => !value)}>
                            <Smile data-icon="inline-start" aria-hidden="true" />Emoji
                        </Button>
                        <Button type="button" size="sm" variant="ghost" aria-expanded={locationOpen} aria-controls="post-location-field"
                            onClick={() => setLocationOpen(value => !value)}>
                            <MapPin data-icon="inline-start" aria-hidden="true" />Location
                        </Button>
                    </div>
                    <p id="post-length" className="text-xs text-muted-foreground">
                        {length > 280 ? "Long post · " : ""}{length.toLocaleString()} / 10,000
                    </p>
                </div>
                <div id="post-emoji-options" hidden={!emojiOpen}>
                    {emojiOpen && (
                        <div className="flex flex-wrap gap-1 pt-2" role="group" aria-label="Emoji choices">
                            {emojiChoices.map(({ label, symbol }) => (
                                <Button key={label} type="button" size="icon" variant="outline" aria-label={"Insert " + label}
                                    onClick={() => addEmoji(symbol)}>{symbol}</Button>
                            ))}
                        </div>
                    )}
                </div>
                <div id="post-location-field" hidden={!locationOpen}>
                    <Field className="mt-3">
                        <FieldLabel htmlFor="post-location">Post location</FieldLabel>
                        <Input id="post-location" maxLength={160} value={draft.location}
                            onChange={event => onChange("location", event.target.value)} />
                    </Field>
                </div>
            </div>
            {isJob && (
                <FieldGroup className="gap-4">
                    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                        <Field>
                            <FieldLabel htmlFor="job-company">Company</FieldLabel>
                            <Input id="job-company" required maxLength={160} value={draft.company}
                                onChange={event => onChange("company", event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="job-title">Job title</FieldLabel>
                            <Input id="job-title" required maxLength={160} value={draft.title}
                                onChange={event => onChange("title", event.target.value)} />
                        </Field>
                    </div>
                    <Field>
                        <FieldLabel htmlFor="job-source-domain">Source email domain</FieldLabel>
                        <Input id="job-source-domain" maxLength={253} value={draft.sourceDomain ?? ""}
                            autoCapitalize="none" autoComplete="off" spellCheck={false} placeholder="example.com"
                            aria-describedby="job-source-domain-description"
                            onChange={event => onChange("sourceDomain", event.target.value)} />
                        <FieldDescription id="job-source-domain-description">
                            Optional. Enter the employer’s email domain for its icon. Leave blank if you’re unsure of the source.
                        </FieldDescription>
                    </Field>
                    <fieldset className="grid gap-3 rounded-lg border p-4">
                        <legend className="px-1 text-sm font-medium">Academic eligibility (optional)</legend>
                        <FieldDescription>Everyone in the audience sees the job. Applying requires the selected information to have synced within seven days.</FieldDescription>
                        <Field>
                            <FieldLabel htmlFor="academic-source">Student data source</FieldLabel>
                            <select id="academic-source" className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                                value={draft.academicSource ?? ""} onChange={event => onChange("academicSource", event.target.value)}
                                required={draft.minimumCgpa != null || draft.noActiveBacklogs}>
                                <option value="">Choose a source</option>
                                {Array.isArray(sources.data) && sources.data.map(id => <option key={id}>{id}</option>)}
                            </select>
                            {sources.isError && <FieldDescription>Could not load student sources.</FieldDescription>}
                            {sources.data?.length === 0 && <FieldDescription>Configure student sync to use these rules.</FieldDescription>}
                        </Field>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <Field>
                                <FieldLabel htmlFor="minimum-cgpa">Minimum CGPA</FieldLabel>
                                <Input id="minimum-cgpa" type="number" min="0" max={draft.gradingScale} step="any"
                                    required={draft.gradingScale != null} value={draft.minimumCgpa ?? ""}
                                    onChange={event => onChange("minimumCgpa", event.target.value ? event.target.valueAsNumber : undefined)} />
                            </Field>
                            <Field>
                                <FieldLabel htmlFor="grading-scale">Scale maximum</FieldLabel>
                                <Input id="grading-scale" type="number" min="0" step="any" placeholder="e.g. 10"
                                    required={draft.minimumCgpa != null} value={draft.gradingScale ?? ""}
                                    onChange={event => onChange("gradingScale", event.target.value ? event.target.valueAsNumber : undefined)} />
                            </Field>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked={draft.noActiveBacklogs ?? false}
                                onChange={event => onChange("noActiveBacklogs", event.target.checked)} />
                            No active backlogs
                        </label>
                    </fieldset>
                    <Field>
                        <FieldLabel htmlFor="job-requirements">Requirements</FieldLabel>
                        <Textarea id="job-requirements" rows={3} maxLength={5_000} value={draft.requirements}
                            onChange={event => onChange("requirements", event.target.value)} />
                    </Field>
                    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                        <Field>
                            <FieldLabel htmlFor="job-deadline">Application deadline</FieldLabel>
                            <Input id="job-deadline" type="datetime-local" value={deadlineText}
                                onChange={event => onDeadlineChange(event.target.value)} />
                        </Field>
                        <Field>
                            <FieldLabel htmlFor="job-contact">Contact</FieldLabel>
                            <Input id="job-contact" maxLength={320} value={draft.contact}
                                onChange={event => onChange("contact", event.target.value)} />
                        </Field>
                    </div>
                    <ApplicationFields details={draft} onFormChange={onFormChange}
                        onNotesChange={value => onChange("applicationInstructions", value)} />
                </FieldGroup>
            )}
        </FieldGroup>
    );
}
