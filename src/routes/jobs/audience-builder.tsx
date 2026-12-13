import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, BadgeCheck, Bookmark, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Eye, ListFilter, Plus, SearchX, SquareStack, Users, X } from "lucide-react";
import { useState, type ComponentProps } from "react";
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

function Picker({ className, ...props }: ComponentProps<"select">) {
    return <div className={`relative min-w-0 ${className ?? ""}`}>
        <select {...props} className="h-9 w-full appearance-none truncate rounded-md border border-input bg-background pl-3 pr-8 text-sm shadow-sm hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        <ChevronDown aria-hidden className="pointer-events-none absolute right-2.5 top-2.5 size-4 text-muted-foreground" />
    </div>;
}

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
        return <fieldset aria-label="Filter group" className={depth ? "min-w-0 space-y-3 border-l-2 border-link/30 pl-2" : "min-w-0 space-y-3"}>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold">
                    <ListFilter aria-hidden className="size-4 text-muted-foreground" />{depth ? "Group" : "Conditions"}
                </span>
                <Picker aria-label="Combine conditions" value={rule.join}
                    onChange={event => change({ ...rule, join: event.target.value as Group["join"] })}>
                    <option value="and">Match all (AND)</option><option value="or">Match any (OR)</option>
                </Picker>
            </div>
            {!rule.rules.length && <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-6 text-center text-sm">
                <p className="font-medium">All users are included</p>
                <p className="mt-1 text-muted-foreground">Add a condition to narrow the audience.</p>
            </div>}
            {rule.rules.map((item, i) => <div key={i} className="min-w-0">
                {i > 0 && <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase text-muted-foreground">
                    {rule.join}<span className="h-px flex-1 bg-border" />
                </div>}
                <div className="flex items-start gap-1">
                    <div className="min-w-0 flex-1">
                        <RuleEditor fields={fields} rule={item} depth={depth + 1}
                            change={next => change({ ...rule, rules: rule.rules.map((old, j) => i === j ? next : old) })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="size-9 shrink-0 text-muted-foreground"
                        aria-label={`Remove ${"join" in item ? "group" : "condition"} ${i + 1}`}
                        disabled={depth > 0 && rule.rules.length === 1}
                        onClick={() => change({ ...rule, rules: rule.rules.filter((_, j) => i !== j) })}>
                        <X aria-hidden className="size-4" />
                    </Button>
                </div>
            </div>)}
            <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" className="gap-1.5 px-2.5" onClick={() => append(condition())}>
                    <Plus aria-hidden className="size-4" />Add condition
                </Button>
                {depth < 4 && <Button type="button" variant="ghost" size="sm" className="gap-1.5 px-2"
                    onClick={() => append({ join: "or", rules: [condition()] })}>
                    <SquareStack aria-hidden className="size-4" />Add group
                </Button>}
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
        <Picker className={label(field).length <= 8 ? "flex-[1_1_7rem]" : "flex-[1_1_11.5rem]"}
            aria-label="Attribute" value={field} onChange={e => change(condition(e.target.value))}>
            {Object.keys(fields).map(key => <option key={key} value={key}>{label(key)}</option>)}
        </Picker>
        <Picker className="flex-[1_1_9rem]" aria-label="Operator" value={op} onChange={e => {
            const next = e.target.value;
            change(next === "present" || next === "missing" ? { field, op: next } : literal(next));
        }}>
            {choices.map(key => <option key={key} value={key}>{operators[key]}</option>)}
        </Picker>
        {needsValue && <>
            {compatible.length > 0 && <Picker className={other ? "flex-[1_1_11rem]" : "flex-[1_1_6.5rem]"} aria-label="Compare with" value={other ?? ""}
                onChange={e => change(e.target.value ? { field, op, other: e.target.value } : literal(op))}>
                <option value="">A value</option>
                {compatible.map(key => <option key={key} value={key}>{label(key)}</option>)}
            </Picker>}
            {!other && (kind === "boolean"
                ? <Picker className="flex-[1_1_5rem]" aria-label="Value" value={value} onChange={e => change({ field, op, value: e.target.value })}>
                    <option value="true">Yes</option><option value="false">No</option>
                </Picker>
                : <Input aria-label="Value" placeholder="Value" className="h-9 min-w-0 flex-[1_1_5rem]" required type={kind === "string" ? "text" : kind}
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
    const total = matches.data?.total ?? 0;
    return <section className="workspace-page">
        <header className="flex flex-wrap items-end justify-between gap-4">
            <div>
                <Link className="mb-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground" to={manageJobsPath}>
                    <ArrowLeft aria-hidden className="size-3.5" />Manage jobs
                </Link>
                <h1 className="text-xl font-semibold tracking-tight">Audience Builder</h1>
                <p className="mt-1 text-sm text-muted-foreground">Save a filter to reach everyone who matches it when you publish.</p>
            </div>
            <div className="grid w-full min-w-0 gap-1.5 sm:w-72">
                <label htmlFor="saved-audience" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <Bookmark aria-hidden className="size-3.5" />Saved audience
                </label>
                <Picker id="saved-audience" disabled={save.isPending} value={id}
                    onChange={e => open(saved.find(item => item.id === Number(e.target.value)))}>
                    <option value={0}>New audience</option>
                    {saved.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Picker>
            </div>
        </header>
        <div className="grid min-w-0 items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1.8fr)_minmax(20rem,1fr)]">
            <form className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-sm" onSubmit={event => {
                event.preventDefault();
                if (preview === group && page === 0) void matches.refetch();
                setPage(0);
                setPreview(group);
            }}>
                <fieldset disabled={save.isPending} className="min-w-0">
                    <label className="grid gap-2 border-b p-4 text-sm font-semibold sm:p-5">Audience name
                        <Input className="font-normal" placeholder="e.g. Final-year Computer Science" maxLength={100} value={name}
                            onChange={e => { setName(e.target.value); save.reset(); }} />
                    </label>
                    <div className="min-w-0 p-4 sm:p-5">
                        <RuleEditor fields={fields} rule={group} change={next => {
                            if ("join" in next) setGroup(next);
                            setPreview(null);
                            save.reset();
                        }} />
                        <details className="group mt-4 text-xs leading-5 text-muted-foreground">
                            <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 hover:text-foreground">
                                <CircleHelp aria-hidden className="size-3.5" />How filters work
                                <ChevronDown aria-hidden className="size-3.5 group-open:rotate-180" />
                            </summary>
                            <p className="mt-2">Missing values only match “is missing”. All conditions apply to one record at a time. Choose Source to limit matches to one connector.</p>
                            <p className="mt-2">Final year compares current and graduation years. If either is missing, it compares year of study with program length. Without a complete pair, final year is unknown. The Engineering starter also requires department to equal Engineering.</p>
                        </details>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 rounded-b-xl border-t bg-muted/30 p-4">
                        <Button type="submit" size="sm" variant="outline" className="flex-1 gap-1.5 sm:flex-none" disabled={matches.isFetching}>
                            <Eye aria-hidden className="size-4" />Preview matches
                        </Button>
                        <Button type="button" size="sm" className="flex-1 sm:flex-none"
                            disabled={!name.trim() || !group.rules.length || !matches.isSuccess || !preview || matches.isFetching}
                            onClick={() => save.mutate()}>{save.isPending ? "Saving…" : id ? "Update audience" : "Save audience"}</Button>
                    </div>
                </fieldset>
                {save.isSuccess && <p className="px-4 pb-4 text-sm text-success" role="status">Audience saved. Changes apply to future posts.</p>}
                {save.isError && <p className="p-4 text-sm text-destructive" role="alert">{requestError(save.error, "Could not save the audience.")}</p>}
            </form>
            <section aria-label="Audience preview" className="min-w-0 rounded-xl border bg-card text-card-foreground shadow-sm">
                <header className="space-y-1.5 border-b p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 text-sm font-semibold"><Users aria-hidden className="size-4 text-muted-foreground" />Preview</h2>
                        {preview && matches.data && <span role="status" className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">
                            {total} unique {total === 1 ? "match" : "matches"}
                        </span>}
                    </div>
                    <p className="text-xs text-muted-foreground">Only placement-verified users can receive posts.</p>
                </header>
                {!preview && <p className="p-6 text-center text-sm text-muted-foreground" role="status">Preview your changes before saving.</p>}
                {matches.isFetching && <p className="p-4 text-sm" role="status">Finding users…</p>}
                {matches.isError && <p className="p-4 text-sm text-destructive" role="alert">{requestError(matches.error, "Could not preview the filter.")}</p>}
                {preview && matches.data && <>
                    {!total && <div className="grid justify-items-center gap-2 p-8 text-center text-sm">
                        <SearchX aria-hidden className="size-5 text-muted-foreground" />
                        <p className="font-medium">No users match</p>
                        <p className="text-muted-foreground">Try fewer conditions or check for missing data.</p>
                    </div>}
                    <ul className="max-h-[32rem] divide-y overflow-y-auto">
                        {matches.data.users.map(user => <li key={user.id} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-muted/40">
                            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium uppercase">
                                {user.firstname[0]}{user.lastname[0]}
                            </span>
                            <div className="min-w-0 flex-1 break-words">
                                <p className="font-medium">{user.firstname} {user.lastname}</p>
                                <p className="text-xs text-muted-foreground">{user.email}</p>
                            </div>
                            <span className={user.verified ? "flex items-center gap-1 text-xs text-success" : "text-xs text-muted-foreground"}>
                                {user.verified && <BadgeCheck aria-hidden className="size-4" />}
                                {user.verified ? "Verified" : "Unverified"}
                            </span>
                        </li>)}
                    </ul>
                    {(total > 25 || page > 0) && <footer className="flex items-center justify-between border-t p-3 text-xs text-muted-foreground">
                        <Button size="sm" variant="outline" disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft aria-hidden className="size-4" />Previous</Button>
                        Page {page + 1} of {Math.ceil(total / 25)}
                        <Button size="sm" variant="outline" disabled={(page + 1) * 25 >= total} onClick={() => setPage(page + 1)}>Next<ChevronRight aria-hidden className="size-4" /></Button>
                    </footer>}
                </>}
            </section>
        </div>
    </section>;
}
