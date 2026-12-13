import { Building2, CalendarDays, MapPin } from "lucide-react";
import { useId, useState, type PropsWithChildren, type ReactNode, type Ref } from "react";
import { Link } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { apiBaseUrl } from "@/config/api";
import { cn } from "@/lib/utils";
import type { JobDraft } from "./api";

const urlPattern = /(https?:\/\/[^\s<>"']+[^\s<>"'.,!?;:()[\]{}])/gi;
const dateLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const deadlineLabel = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function CompanyIcon({ company, iconPath }: { company: string; iconPath?: string }) {
    const initials = company.trim().split(/\s+/).slice(0, 2).map(word => [...word][0]).join("").toLocaleUpperCase();
    return (
        <Avatar key={iconPath} aria-hidden="true" className="size-11 rounded-lg">
            {iconPath && (
                <AvatarImage
                    src={apiBaseUrl + iconPath}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="rounded-lg border bg-white object-contain p-1.5"
                />
            )}
            <AvatarFallback className="rounded-lg bg-secondary text-sm font-semibold text-secondary-foreground">
                {initials || <Building2 className="size-5" />}
            </AvatarFallback>
        </Avatar>
    );
}
function PostText({ text, limit, label = "description" }: { text: string; limit?: number; label?: string }) {
    const [expanded, setExpanded] = useState(false);
    const id = useId();
    const lines = text.split("\n");
    const excerpt = limit === undefined ? text : [...lines.slice(0, 3).join("\n")].slice(0, limit).join("");
    const shortened = excerpt.length < text.length;
    // Keep a partial link out of the excerpt so it never points to a truncated URL.
    const preview = shortened && !/\s/.test(text[excerpt.length])
        ? excerpt.replace(/\S+$/, "") || (/^https?:\/\//i.test(excerpt) ? "" : excerpt)
        : excerpt;
    const parts = (shortened && !expanded ? preview.trimEnd() : text).split(urlPattern);
    return (
        <div>
            <p id={id} className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">
                {parts.map((part, index) => index % 2 ? (
                    <a key={index} href={part} target="_blank" rel="noopener noreferrer"
                        className="rounded-sm text-link underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{part}</a>
                ) : part)}
                {shortened && !expanded && "…"}
            </p>
            {shortened && (
                <Button type="button" variant="link" className="px-0" aria-expanded={expanded} aria-controls={id}
                    onClick={() => setExpanded(value => !value)}>
                    {expanded ? "Show less" : "Show more"}<span className="sr-only"> {label}</span>
                </Button>
            )}
        </div>
    );
}

export function JobCard({ job, action, children, detail = false, detailPath, iconPath, titleRef }: PropsWithChildren<{
    job: JobDraft & { publishedAt?: string };
    action?: ReactNode;
    detail?: boolean;
    detailPath?: string;
    iconPath?: string;
    titleRef?: Ref<HTMLHeadingElement>;
}>) {
    const titleID = useId();
    const isJob = job.kind === "job";
    const title = isJob ? job.title : "Placement update";
    const Title = detail ? "h1" : "h2";
    const SectionTitle = detail ? "h2" : "h3";
    return (
        <article aria-labelledby={titleID} className={cn("flex min-w-0 flex-col gap-4 rounded-lg border bg-card p-4 text-card-foreground", detail ? "sm:gap-6 sm:p-8" : "sm:p-5")}>
            <header className="flex min-w-0 items-start gap-3">
                {isJob && <CompanyIcon company={job.company} iconPath={job.sourceDomain ? iconPath : undefined} />}
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm text-muted-foreground">
                        {isJob && <span className="font-medium text-foreground [overflow-wrap:anywhere]">{job.company}</span>}
                        {job.publishedAt && <time dateTime={job.publishedAt}>{dateLabel.format(new Date(job.publishedAt))}</time>}
                    </div>
                    <Title id={titleID} ref={titleRef} tabIndex={detail ? -1 : undefined}
                        className={cn("font-semibold leading-snug [overflow-wrap:anywhere]", detail ? "text-2xl sm:text-3xl" : "text-lg", !detail && !isJob && "sr-only")}>
                        {detailPath && isJob ? (
                            <Link to={detailPath} className="rounded-sm underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{title}</Link>
                        ) : title}
                    </Title>
                </div>
            </header>
            {(isJob || job.location) && (
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-y py-3">
                    <div className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">
                        {isJob && (
                            <p className="flex items-start gap-2 font-medium text-foreground">
                                <CalendarDays className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                                {job.deadline ? <span>Apply by <time dateTime={job.deadline}>{deadlineLabel.format(new Date(job.deadline))}</time></span> : <span>No deadline listed</span>}
                            </p>
                        )}
                        {job.location && (
                            <p className="flex items-start gap-2 [overflow-wrap:anywhere]">
                                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{job.location}
                            </p>
                        )}
                    </div>
                    {isJob && action}
                </div>
            )}
            {(job.minimumCgpa != null || job.noActiveBacklogs) && (
                <p className="text-sm font-medium">
                    {[
                        job.minimumCgpa != null && `Minimum CGPA ${job.minimumCgpa}/${job.gradingScale}`,
                        job.noActiveBacklogs && "No active backlogs",
                    ].filter(Boolean).join(" · ")}
                </p>
            )}
            {job.requirements && (
                <section className="flex flex-col gap-1">
                    <SectionTitle className="text-sm font-semibold">Requirements</SectionTitle>
                    <PostText text={job.requirements} limit={detail ? undefined : 160} label="requirements" />
                </section>
            )}
            <section className="flex flex-col gap-1">
                {isJob && detail && <h2 className="text-sm font-semibold">About the role</h2>}
                <PostText text={job.description} limit={detail ? undefined : 280} />
            </section>
            {(job.applicationInstructions || job.contact) && (
                <section className="flex flex-col gap-1 border-t pt-4">
                    <SectionTitle className="text-sm font-semibold">{job.applicationInstructions ? "Application notes" : "Contact"}</SectionTitle>
                    {job.applicationInstructions && <PostText text={job.applicationInstructions} limit={detail ? undefined : 160} label="application notes" />}
                    {job.contact && <p className="text-sm text-muted-foreground [overflow-wrap:anywhere]">{job.contact}</p>}
                </section>
            )}
            {detailPath && !isJob && (
                <Button asChild variant="link" size="sm" className="self-start px-0"><Link to={detailPath}>View post</Link></Button>
            )}
            {children}
        </article>
    );
}
