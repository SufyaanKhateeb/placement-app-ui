import { useId } from "react";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { validApplicationForm, type ApplicationDetails } from "./api";

export function ApplicationFields({ details, onChange }: {
    details: ApplicationDetails;
    onChange: (field: keyof ApplicationDetails, value: string) => void;
}) {
    const id = useId();
    const invalid = !validApplicationForm(details.applicationFormUrl);
    return (
        <FieldGroup className="gap-4">
            <Field data-invalid={invalid || undefined}>
                <FieldLabel htmlFor={id + "-url"}>Google Forms link (optional)</FieldLabel>
                <Input id={id + "-url"} inputMode="url" maxLength={2048} value={details.applicationFormUrl ?? ""}
                    aria-invalid={invalid || undefined} aria-describedby={id + "-hint"}
                    onChange={event => onChange("applicationFormUrl", event.target.value)} />
                <FieldDescription id={id + "-hint"} className={invalid ? "text-destructive" : undefined}>
                    {invalid
                        ? "Enter an HTTPS responder link from forms.gle or a docs.google.com/forms link ending in /viewform."
                        : "In Google Forms, copy the responder link. Students use it when they select Apply."}
                </FieldDescription>
            </Field>
            <Field>
                <FieldLabel htmlFor={id + "-notes"}>Application notes (optional)</FieldLabel>
                <Textarea id={id + "-notes"} rows={3} maxLength={5000} value={details.applicationInstructions}
                    aria-describedby={id + "-notes-hint"}
                    onChange={event => onChange("applicationInstructions", event.target.value)} />
                <FieldDescription id={id + "-notes-hint"}>Add details students need, such as documents to prepare.</FieldDescription>
            </Field>
        </FieldGroup>
    );
}
