import { Spinner } from "@/components/ui/spinner";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Link } from "react-router-dom";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/config/api";
import { adminFormsPath } from "@/routes/forms/api";
import { applicationFormsPath, type ApplicationDetails, type ApplicationFormChoice, type ApplicationFormSelection } from "./api";

export function ApplicationFields({ details, onNotesChange, onFormChange }: {
    details: ApplicationDetails;
    onNotesChange: (value: string) => void;
    onFormChange: (selection: ApplicationFormSelection) => void;
}) {
    const id = useId();
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const forms = useQuery({
        queryKey: ["jobApplicationForms", user?.id],
        queryFn: async ({ signal }) => (await api.get<ApplicationFormChoice[]>(applicationFormsPath, { signal })).data,
        retry: false,
    });
    const choices = forms.data ?? [];
    const versions = choices.map(form => ({ ...form, value: `${form.id}:${form.version}` }));
    const value = details.applicationFormId ? `${details.applicationFormId}:${details.applicationFormVersion}` : "none";
    const items = [
        { value: "none", label: "No form · one-click Apply" },
        ...versions.map(form => ({ value: form.value, label: `${form.title} (v${form.version})` })),
    ];
    if (!items.some(item => item.value === value)) {
        items.push({ value, label: `Current attachment (v${details.applicationFormVersion})` });
    }
    return (
        <FieldGroup className="gap-4">
            <Field>
                <FieldLabel htmlFor={id + "-form"}>Application form (optional)</FieldLabel>
                <select id={id + "-form"} aria-describedby={id + "-hint"} value={value}
                    className="h-10 min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onChange={event => {
                        const form = versions.find(option => option.value === event.target.value);
                        onFormChange({ applicationFormId: form?.id, applicationFormVersion: form?.version });
                    }}>
                    {items.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                <FieldDescription id={id + "-hint"}>
                    {forms.isPending && <Spinner aria-label="Loading published job application forms" className="inline-block align-middle" />}
                    {forms.isError && "Could not load published job application forms. "}
                    {forms.isSuccess && choices.length === 0 && "No job application forms are published yet. "}
                    {forms.isSuccess && choices.length > 0 && "Choose the form students complete when they apply. "}
                    {user?.permissions.includes(permissions.manageForms) && (
                        <Link to={adminFormsPath} target="_blank" rel="noopener">Create a job application form in Manage forms (new tab)</Link>
                    )}
                </FieldDescription>
            </Field>
            <Field>
                <FieldLabel htmlFor={id + "-notes"}>Application notes (optional)</FieldLabel>
                <Textarea id={id + "-notes"} rows={3} maxLength={5000} value={details.applicationInstructions}
                    aria-describedby={id + "-notes-hint"}
                    onChange={event => onNotesChange(event.target.value)} />
                <FieldDescription id={id + "-notes-hint"}>Add details students need, such as documents to prepare.</FieldDescription>
            </Field>
        </FieldGroup>
    );
}
