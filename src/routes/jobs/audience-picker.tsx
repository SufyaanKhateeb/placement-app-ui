import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { requestError, type RoleChoice } from "@/routes/forms/api";
import { recipientLabel, type JobAudience, type useAudienceEstimate } from "./api";

export function AudiencePicker({ audience, roles, onChange }: {
    audience: JobAudience;
    roles: RoleChoice[];
    onChange: (value: JobAudience) => void;
}) {
    const [search, setSearch] = useState("");
    const term = search.trim().toLowerCase();
    const matches = roles.filter(role => role.name.toLowerCase().includes(term) || role.key.toLowerCase().includes(term));

    return (
        <FieldSet className="min-w-0 gap-4" aria-describedby="job-audience-rule">
            <FieldLegend>Audience</FieldLegend>
            <FieldDescription id="job-audience-rule">Only placement-verified students can receive posts. Select roles to narrow the audience, or choose all verified users to reach every eligible student.</FieldDescription>
            <FieldGroup className="gap-4">
                <Field orientation="horizontal">
                    <Checkbox id="job-verified-users" checked={audience.verifiedUsers}
                        onCheckedChange={checked => onChange({ ...audience, verifiedUsers: checked === true })} />
                    <FieldLabel htmlFor="job-verified-users">All verified users</FieldLabel>
                </Field>
                <Field>
                    <FieldLabel htmlFor="job-role-search">Search roles</FieldLabel>
                    <Input id="job-role-search" type="search" value={search} onChange={event => setSearch(event.target.value)} />
                </Field>
                <div role="group" aria-label="Matching roles" className="flex max-h-52 flex-col gap-1 overflow-y-auto rounded-md border p-2">
                    {matches.length === 0 && <p className="p-2 text-sm text-muted-foreground">No roles match your search.</p>}
                    {matches.map(role => {
                        const checked = audience.roleIds.includes(role.id);
                        return (
                            <Field key={role.id} orientation="horizontal" className="min-h-9 px-2">
                                <Checkbox id={"job-role-" + role.id} checked={checked}
                                    disabled={!checked && audience.roleIds.length >= 100}
                                    onCheckedChange={selected => onChange({
                                        ...audience,
                                        roleIds: selected === true
                                            ? [...audience.roleIds, role.id].sort((a, b) => a - b)
                                            : audience.roleIds.filter(id => id !== role.id),
                                    })} />
                                <FieldLabel className="min-w-0 break-words py-2" htmlFor={"job-role-" + role.id}>{role.name}</FieldLabel>
                            </Field>
                        );
                    })}
                </div>
                {audience.roleIds.length === 100 && <FieldDescription>You can select up to 100 roles.</FieldDescription>}
                <AudienceSummary audience={audience} roles={roles} />
            </FieldGroup>
        </FieldSet>
    );
}

export function AudienceSummary({ audience, roles }: { audience: JobAudience; roles: RoleChoice[] }) {
    if (!audience.verifiedUsers && !audience.roleIds.length) return <p className="text-sm text-muted-foreground">No audience selected.</p>;
    return (
        <ul aria-label="Selected audience" className="flex flex-wrap gap-2">
            {audience.verifiedUsers && <li><Badge variant="secondary">All verified users</Badge></li>}
            {audience.roleIds.map(id => (
                <li key={id}><Badge variant="secondary" className="max-w-full whitespace-normal break-words">
                    {roles.find(role => role.id === id)?.name ?? "Role #" + id}
                </Badge></li>
            ))}
        </ul>
    );
}

export function AudienceEstimate({ estimate }: { estimate: ReturnType<typeof useAudienceEstimate> }) {
    if (estimate.isError) return (
        <div className="flex flex-col items-start gap-2 text-sm">
            <p role="alert">{requestError(estimate.error, "Could not estimate the audience.")}</p>
            <Button type="button" size="sm" variant="outline" onClick={() => void estimate.refetch()}>Retry estimate</Button>
        </div>
    );
    return (
        <p role="status" className="text-sm font-medium">
            {estimate.isFetching ? "Estimating recipients…" : estimate.data ? "Estimated delivery to " + recipientLabel(estimate.data.recipientCount) : ""}
        </p>
    );
}