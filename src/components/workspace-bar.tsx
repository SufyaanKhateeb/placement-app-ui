import { useEffect, useRef, useState } from "react";
import { ChevronRight, Search, X, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "./ui/button";

type Group = { title: string; links: { label: string; icon: LucideIcon; to: string; end?: boolean }[] };

export function WorkspaceBar({ groups }: { groups: Group[] }) {
    const { pathname } = useLocation();
    const dialog = useRef<HTMLDialogElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const [query, setQuery] = useState("");
    const pages = groups.flatMap(group => group.links.map(page => ({ ...page, group: group.title })));
    const current = pages.find(page => pathname === page.to || (!page.end && pathname.startsWith(page.to + "/")));
    const matches = pages.filter(page => page.label.toLowerCase().includes(query.toLowerCase().trim()));

    function open() {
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
        <div className="workspace-bar hidden min-w-0 items-center gap-2 text-sm md:flex">
            <span className="text-muted-foreground">{current?.group ?? "Workspace"}</span>
            <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate font-medium">{current?.label ?? (pathname === "/admin/invitation" ? "Admin invitation" : "Account")}</span>
            <Button onClick={open} variant="outline" size="sm" className="ml-auto gap-2 text-muted-foreground" aria-haspopup="dialog">
                <Search aria-hidden className="size-4" />Go to page
                <kbd className="ml-2 rounded border px-1.5 text-[11px]">{navigator.platform.includes("Mac") ? "⌘ K" : "Ctrl K"}</kbd>
            </Button>
        </div>
        <dialog ref={dialog} aria-label="Go to page" className="page-switcher" onClose={() => setQuery("")}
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
