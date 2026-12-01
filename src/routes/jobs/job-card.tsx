import { Building2, CalendarDays, MapPin } from "lucide-react";
import type { PropsWithChildren } from "react";
import type { JobDraft } from "./api";

function PostText({ text }: { text: string }) {
    return (
        <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
            {text.split(/(https?:\/\/[^\s<>"']+[^\s<>"'.,!?;:()[\]{}])/gi).map((part, index) =>
                index % 2 ? <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="text-link underline underline-offset-2">{part}</a> : part)}
        </p>
    );
}

export function JobCard({ job, children }: PropsWithChildren<{ job: JobDraft }>) {
    return (
        <article className="flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 text-card-foreground sm:p-6">
            {job.kind === "job" && <header className="flex items-start gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                    <Building2 className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 break-words">
                    <p className="text-sm text-muted-foreground">{job.company}</p>
                    <h2 className="text-lg font-semibold">{job.title}</h2>
                </div>
            </header>}
            <PostText text={job.description} />
            {job.location && (
                <p className="flex items-center gap-2 break-words text-sm text-muted-foreground">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />{job.location}
                </p>
            )}
            {job.requirements && (
                <section className="flex flex-col gap-1">
                    <h3 className="text-sm font-medium">Requirements</h3>
                    <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{job.requirements}</p>
                </section>
            )}
            {job.deadline && (
                <p className="flex items-center gap-2 text-sm">
                    <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
                    <span>Apply by <time dateTime={job.deadline}>{new Date(job.deadline).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time></span>
                </p>
            )}
            {(job.applicationInstructions || job.contact) && (
                <section className="flex flex-col gap-1 border-t pt-4">
                    <h3 className="text-sm font-medium">{job.applicationInstructions ? "Application notes" : "Contact"}</h3>
                    {job.applicationInstructions && <p className="whitespace-pre-wrap break-words text-sm">{job.applicationInstructions}</p>}
                    {job.contact && <p className="break-words text-sm text-muted-foreground">{job.contact}</p>}
                </section>
            )}
            {children}
        </article>
    );
}
