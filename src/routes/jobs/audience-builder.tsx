import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";
import { PermissionGuard } from "@/auth/permission-guard";
import { permissions } from "@/auth/permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import { audiencesPath, manageJobsPath, useAudiences, type Fields, type Rule, type SavedAudience } from "./api";

type Group = Extract<Rule, { join: string }>;
type Match = { id: number; firstname: string; lastname: string; email: string; verified: boolean };
const control = "h-9 max-w-full rounded-md border bg-background px-2 text-sm";
const operators: Record<string, string> = {
    eq: "equals", ne: "does not equal", contains: "contains", gt: "greater than", gte: "at least",
    lt: "less than", lte: "at most", missing: "is missing", present: "has a value",
};

function label(key: string) {
    if (key.startsWith("custom.")) {
        const [, kind, name] = key.split(".");
        return name + " (" + kind + ")";
    }
    if (key === "cgpa" || key === "cgpaScale") return key === "cgpa" ? "CGPA" : "CGPA scale";
    return key[0].toUpperCase() + key.slice(1).replace(/[A-Z]/g, c => " " + c.toLowerCase());
}

function condition(field = "email"): Rule {
    return { field, op: "present" };
}

function RuleEditor({ rule, fields, change, depth = 0 }: {
    rule: Rule; fields: Fields; change: (next: Rule) => void; depth?: number;
}) {
    if ("join" in rule) {
        const append = (item: Rule) => change({ ...rule, rules: [...rule.rules, item] });
        return <fieldset className="grid min-w-0 gap-3 rounded-lg border p-2 sm:p-3">
            <legend className="px-1 text-sm">Filter group</legend>
            <select aria-label="Combine conditions" className={control + " w-fit"} value={rule.join}
                onChange={event => change({ ...rule, join: event.target.value as Group["join"] })}>
                <option value="and">Match all (AND)</option><option value="or">Match any (OR)</option>
            </select>
            {rule.rules.map((item, i) => <div key={i} className="flex min-w-0 flex-wrap items-start gap-2">
                <div className="min-w-0 flex-auto">
                    <RuleEditor fields={fields} rule={item} depth={depth + 1}
                        change={next => change({ ...rule, rules: rule.rules.map((old, j) => i === j ? next : old) })} />
                </div>
                <Button type="button" variant="ghost" size="sm" disabled={depth > 0 && rule.rules.length === 1}
                    onClick={() => change({ ...rule, rules: rule.rules.filter((_, j) => i !== j) })}>Remove</Button>
            </div>)}
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => append(condition())}>Add condition</Button>
                {depth < 4 && <Button type="button" variant="outline" size="sm"
                    onClick={() => append({ join: "or", rules: [condition()] })}>Add group</Button>}
            </div>
        </fieldset>;
    }
    const { field, op, value, other } = rule;
    const { kind, scale } = fields[field];
    const compatible = Object.keys(fields).filter(key => key !== field && fields[key].scale === scale);
    const choices = ["eq", "ne", "missing", "present"];
    if (kind === "string") choices.push("contains");
    if (kind === "number" || kind === "date") choices.push("gt", "gte", "lt", "lte");
    const needsValue = op !== "missing" && op !== "present";
    const literal = (next: string): Rule => ({ field, op: next, value: kind === "boolean" ? "true" : "" });
    return <div className="flex flex-wrap gap-2">
        <select className={control} aria-label="Attribute" value={field} onChange={e => change(condition(e.target.value))}>
            {Object.keys(fields).map(key => <option key={key} value={key}>{label(key)}</option>)}
        </select>
        <select className={control} aria-label="Operator" value={op} onChange={e => {
            const next = e.target.value;
            change(next === "present" || next === "missing" ? { field, op: next } : literal(next));
        }}>
            {choices.map(key => <option key={key} value={key}>{operators[key]}</option>)}
        </select>
        {needsValue && <>
            {compatible.length > 0 && <select className={control} aria-label="Compare with" value={other ?? ""}
                onChange={e => change(e.target.value ? { field, op, other: e.target.value } : literal(op))}>
                <option value="">A value</option>
                {compatible.map(key => <option key={key} value={key}>{label(key)}</option>)}
            </select>}
            {!other && (kind === "boolean"
                ? <select className={control} aria-label="Value" value={value} onChange={e => change({ field, op, value: e.target.value })}>
                    <option value="true">Yes</option><option value="false">No</option>
                </select>
                : <Input aria-label="Value" className="w-44 max-w-full" required type={kind === "string" ? "text" : kind}
                    step={kind === "number" ? "any" : undefined} value={value ?? ""} onChange={e => change({ field, op, value: e.target.value })} />)}
        </>}
    </div>;
}

export function AudienceBuilderPage() {
    return <PermissionGuard permission={permissions.publishJobs} admin><Builder /></PermissionGuard>;
}

function Builder() {
    const catalog = useAudiences();
    const client = useQueryClient();
    const [id, setId] = useState(0);
    const [name, setName] = useState("");
    const [group, setGroup] = useState<Group>({ join: "and", rules: [] });
    const [preview, setPreview] = useState<Group | null>(group);
    const [page, setPage] = useState(0);
    const matches = useQuery({
        queryKey: [audiencesPath, "preview", preview, page],
        enabled: !!preview,
        queryFn: async ({ signal }) => (await api.post<{ users: Match[]; total: number }>(
            audiencesPath + "/preview", { rule: preview?.rules.length ? preview : undefined, page }, { signal },
        )).data,
        retry: false,
    });
    const save = useMutation({
        mutationFn: async () => (await api.post<SavedAudience>(audiencesPath, { id, name, rule: group })).data,
        onSuccess: async item => {
            setId(item.id);
            setName(item.name);
            await client.invalidateQueries({ queryKey: [audiencesPath] });
        },
    });
    function open(item?: SavedAudience) {
        const rule = item?.rule;
        const next: Group = rule && "join" in rule ? rule : { join: "and", rules: rule ? [rule] : [] };
        setId(item?.id ?? 0);
        setName(item?.name ?? "");
        setGroup(next);
        setPage(0);
        setPreview(next);
        save.reset();
    }
    if (catalog.isError) return <p role="alert">Could not load audiences.</p>;
    if (!catalog.data) return <p role="status">Loading audiences…</p>;
    const { fields, saved } = catalog.data;
    return <section className="workspace-page mx-auto max-w-5xl">
        <Link className="text-sm underline" to={manageJobsPath}>Manage jobs</Link>
        <h1 className="text-xl font-semibold">Audience Builder</h1>
        <form className="grid min-w-0 gap-4" onSubmit={event => {
            event.preventDefault();
            if (preview === group && page === 0) void matches.refetch();
            setPage(0);
            setPreview(group);
        }}>
            <fieldset disabled={save.isPending} className="grid min-w-0 gap-4">
                <label className="grid gap-1 text-sm font-medium">Saved audience
                    <select className={control} value={id} onChange={e => open(saved.find(item => item.id === Number(e.target.value)))}>
                        <option value={0}>New audience</option>
                        {saved.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                    </select>
                </label>
                <p className="text-sm text-muted-foreground">Empty filters browse all users. Missing values only match “is missing”. Each group of conditions runs against one student record at a time. Add a source condition to limit the search to one connector.</p>
                <RuleEditor fields={fields} rule={group} change={next => {
                    if ("join" in next) setGroup(next);
                    setPreview(null);
                    save.reset();
                }} />
                <p className="text-sm text-muted-foreground">Final year compares current and graduation calendar years, or year of study and program length if calendar years are unavailable. Without either pair the result is missing. The Engineering starter also needs department to equal Engineering.</p>
                <div className="flex flex-wrap items-end gap-3">
                    <Button type="submit" variant="outline">Preview matches</Button>
                    <label className="grid flex-auto gap-1 text-sm font-medium">Audience name
                        <Input maxLength={100} value={name} onChange={e => { setName(e.target.value); save.reset(); }} />
                    </label>
                    <Button type="button" disabled={!name.trim() || !group.rules.length || !matches.isSuccess || !preview}
                        onClick={() => save.mutate()}>{id ? "Update audience" : "Save audience"}</Button>
                </div>
            </fieldset>
            {save.isSuccess && <p role="status">Audience saved. Changes apply to future posts.</p>}
            {save.isError && <p role="alert">{requestError(save.error, "Could not save the audience.")}</p>}
        </form>
        {!preview && <p role="status">Preview your changes before saving.</p>}
        {matches.isFetching && <p role="status">Finding users…</p>}
        {matches.isError && <p role="alert">{requestError(matches.error, "Could not preview the filter.")}</p>}
        {preview && matches.data && <>
            <h2 role="status" className="font-semibold">{matches.data.total} unique {matches.data.total === 1 ? "match" : "matches"}</h2>
            <p className="text-sm text-muted-foreground">Only placement-verified users can receive posts.</p>
            <ul className="divide-y rounded-lg border">
                {matches.data.users.map(user => <li key={user.id} className="flex flex-wrap justify-between gap-2 p-3 text-sm">
                    <div className="min-w-0 break-words">{user.firstname} {user.lastname}
                        <p className="text-muted-foreground">{user.email}</p></div>
                    <span>{user.verified ? "Verified" : "Unverified"}</span>
                </li>)}
            </ul>
            <div className="flex items-center gap-3 text-sm">
                <Button variant="outline" disabled={!page} onClick={() => setPage(page - 1)}>Previous</Button>
                Page {page + 1}
                <Button variant="outline" disabled={(page + 1) * 25 >= matches.data.total} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
        </>}
    </section>;
}
