import { useEffect, useRef, useState } from "react";
import { ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { Link, useLocation, useMatches } from "react-router-dom";
import { adminJobPath, jobApplicationPath, jobApplicantsPath, myApplicationPath, myApplicationsPath, studentJobPath } from "@/routes/jobs/api";
import { Button } from "./ui/button";

type Group = { title: string; links: { label: string; icon: LucideIcon; to: string; end?: boolean }[] };

export function WorkspaceBar({ groups, canOpenPost }: { groups: Group[]; canOpenPost: boolean }) {
    const { pathname: path, state } = useLocation();
    const pathname = path.replace(/\/$/, "") || "/";
    const routes = useMatches();
    const route = routes[routes.length - 1];
    const id = Number(route?.params.id);
    const application = pathname === jobApplicationPath(id);
    const historyId = Number(state?.applicationId);
    const fromHistory = application && Number.isSafeInteger(historyId) && historyId > 0;
    const section = fromHistory ? myApplicationsPath : pathname;
    const dialog = useRef<HTMLDialogElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const pages = groups.flatMap(group => group.links.map(page => ({ ...page, group: group.title })));
    const current = pages.find(page => section === page.to || (!page.end && section.startsWith(page.to + "/")));
    const detail = typeof route?.handle === "string" ? route.handle : undefined;
    const label = pathname === "/admin/jobs/new" ? "New post"
        : fromHistory ? "Update application"
        : detail === "Submission" ? `Submission #${route.params.id}`
        : detail === "Post" && id > 0 ? `Post #${id}`
        : detail ?? current?.label ?? "Account";
    const parents = [];
    if (detail && current && current.to !== pathname) {
        parents.push({ label: current.label, to: current.to });
        if (Number.isSafeInteger(id) && id > 0) {
            if ((detail === "Answers" || pathname === jobApplicantsPath(id)) && canOpenPost) parents.push({ label: `Post #${id}`, to: adminJobPath(id) });
            if (detail === "Answers") parents.push({ label: "Applicants", to: jobApplicantsPath(id) });
            if (fromHistory) parents.push({ label: "Application history", to: myApplicationPath(historyId) });
            else if (application) parents.push({ label: "Opportunity", to: studentJobPath(id) });
        }
    }
    const matches = pages.filter(page => page.label.toLowerCase().includes(query.toLowerCase().trim()));

    function open() {
        setQuery("");
        dialog.current?.showModal();
        input.current?.focus();
    }

    useEffect(() => {
        function shortcut(event: KeyboardEvent) {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k" && !event.defaultPrevented) {
                event.preventDefault();
                if (dialog.current?.open) dialog.current.close();
                else open();
            }
        }
        document.addEventListener("keydown", shortcut);
        return () => document.removeEventListener("keydown", shortcut);
    }, []);

    return <>
        <nav aria-label="Breadcrumb" data-nested={parents.length > 0}
            className="workspace-bar hidden min-w-0 flex-wrap items-center gap-x-2 gap-y-1 border-b bg-background py-2 text-xs data-[nested=true]:flex md:flex md:text-sm">
            <span className="hidden items-center gap-2 text-muted-foreground md:inline-flex">
                {current?.group ?? "Workspace"}<ChevronRight aria-hidden className="size-3.5" />
            </span>
            {parents.map(parent => <span key={parent.to} className="inline-flex items-center gap-2 text-muted-foreground">
                <Link to={parent.to} className="inline-flex min-h-7 items-center rounded-sm hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring">{parent.label}</Link>
                <ChevronRight aria-hidden className="size-3.5" />
            </span>)}
            <span aria-current="page" className="truncate font-medium">{label}</span>
        </nav>
        <dialog ref={dialog} aria-label="Go to page" className="page-switcher"
            onClick={event => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
            <div className="flex items-center gap-3 border-b px-4 py-2">
                <Search aria-hidden className="size-4 text-muted-foreground" />
                <input ref={input} aria-label="Search pages" placeholder="Search pages…" className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none"
                    value={query} onChange={event => setQuery(event.target.value)}
                    onKeyDown={event => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) dialog.current?.querySelector("a")?.click();
                        if (event.key === "ArrowDown") {
                            event.preventDefault();
                            dialog.current?.querySelector("a")?.focus();
                        }
                    }} />
                <Button size="icon" variant="ghost" className="size-8" aria-label="Close page search" onClick={() => dialog.current?.close()}><X aria-hidden /></Button>
            </div>
            <div className="max-h-[55dvh] overflow-auto p-2">
                {matches.length === 0 && <p className="dashboard-empty" role="status">No matching pages.</p>}
                {matches.map(({ to, label, icon: Icon, group }) =>
                    <Link key={to} to={to} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm hover:bg-muted focus:bg-muted focus:outline-none"
                        onClick={() => dialog.current?.close()}
                        onKeyDown={event => {
                            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                            event.preventDefault();
                            const next = event.key === "ArrowDown" ? event.currentTarget.nextElementSibling : event.currentTarget.previousElementSibling;
                            if (next instanceof HTMLElement) next.focus();
                            else input.current?.focus();
                        }}>
                        <Icon className="size-4" aria-hidden />{label}
                        <span className="ml-auto text-xs text-muted-foreground">{group}</span>
                    </Link>)}
            </div>
        </dialog>
    </>;
}
