import Loading from "@/components/ui/loading";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { api } from "@/config/api";
import { notificationRefreshInterval, notificationsKey, notificationsPath, useNotificationAccount, type Notification, type NotificationPage } from "./api";

const eventLabels: Record<Notification["kind"], string> = {
    job_delivered: "New job opportunity",
    application_questions_changed: "Application questions changed",
    form_submitted: "New form submission",
    form_resubmitted: "Form resubmitted",
    form_approved: "Submission approved",
    form_changes_requested: "Changes requested",
};

export function NotificationsPage() {
    const heading = useRef<HTMLHeadingElement>(null);
    const account = useNotificationAccount();
    const inbox = useInfiniteQuery({
        queryKey: [...notificationsKey, "inbox", account],
        queryFn: async ({ pageParam, signal }) => (
            await api.get<NotificationPage>(notificationsPath, { params: { before: pageParam }, signal })
        ).data,
        initialPageParam: undefined as number | undefined,
        getNextPageParam: page => page.nextBefore,
        enabled: Boolean(account),
        gcTime: 0,
        retry: false,
        refetchInterval: notificationRefreshInterval,
    });
    const ready = inbox.isSuccess && inbox.isFetchedAfterMount;
    const items = ready ? inbox.data.pages.flatMap(page => page.items) : [];

    useEffect(() => {
        heading.current?.focus();
    }, []);

    return (
        <section className="workspace-page mx-auto max-w-3xl">
            <header className="page-intro">
                <h1 ref={heading} tabIndex={-1}>Notifications</h1>
                <p>Open an update to go directly to the related work.</p>
            </header>
            {!ready && !inbox.isError && <Loading label="Loading notifications" />}
            {inbox.isError && (
                <Alert variant="destructive">
                    <AlertDescription className="flex flex-wrap items-center gap-2">
                        Could not load notifications.
                        <Button type="button" size="sm" variant="outline" disabled={inbox.isFetching} onClick={() => void inbox.refetch()}>Retry</Button>
                    </AlertDescription>
                </Alert>
            )}
            {ready && items.length === 0 && (
                <Empty>
                    <EmptyHeader>
                        <EmptyMedia variant="icon"><Bell aria-hidden="true" /></EmptyMedia>
                        <EmptyTitle>No notifications yet</EmptyTitle>
                    </EmptyHeader>
                </Empty>
            )}
            {items.length > 0 && (
                <ul className="workspace-panel divide-y">
                    {items.map(item => <NotificationRow key={item.id} item={item} />)}
                </ul>
            )}
            {ready && inbox.hasNextPage && (
                <Button pending={inbox.isFetchingNextPage} type="button" variant="outline" className="self-start" disabled={inbox.isFetching}
                    onClick={() => void inbox.fetchNextPage()}>Load more notifications</Button>
            )}
        </section>
    );
}

function NotificationRow({ item }: { item: Notification }) {
    const queryClient = useQueryClient();
    const mark = useMutation({
        mutationFn: () => api.patch(notificationsPath + "/" + item.id + "/read", {}),
        onSettled: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
    });
    const read = Boolean(item.readAt) || mark.isSuccess;
    return (
        <li data-unread={!read} className="inbox-row flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
            <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span id={`notification-kind-${item.id}`}>{eventLabels[item.kind]}</span>
                    {!read && <Badge variant="secondary">Unread</Badge>}
                </div>
                <Link to={item.href} aria-describedby={`notification-kind-${item.id}`}
                    className="w-fit break-words rounded-sm text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    {item.title}
                </Link>
                <time className="text-xs text-muted-foreground" dateTime={item.occurredAt}>
                    {new Date(item.occurredAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
                </time>
                {mark.isError && <p role="alert" className="text-sm text-destructive">Could not mark this notification as read.</p>}
            </div>
            <Button pending={mark.isPending} pendingLabel="Marking…" type="button" size="sm" variant="ghost" tabIndex={read ? -1 : 0} aria-disabled={read || mark.isPending}
                aria-label={read ? "Read: " + item.title : "Mark as read: " + item.title}
                onClick={() => { if (!read && !mark.isPending) mark.mutate(); }}>
                {read ? "Read" : "Mark as read"}
            </Button>
        </li>
    );
}
