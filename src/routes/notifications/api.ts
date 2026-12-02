import { useQuery } from "@tanstack/react-query";
import { useGetUserQuery } from "@/auth/queryHooks";
import { api } from "@/config/api";

export const notificationsPath = "/notifications";
export const notificationsKey = ["notifications"] as const;
export const notificationRefreshInterval = 30_000;

export type Notification = {
    id: number;
    kind: "job_delivered" | "application_questions_changed" | "form_submitted" | "form_resubmitted" | "form_approved" | "form_changes_requested";
    occurredAt: string;
    readAt: string | null;
    title: string;
    href: string;
};

export type NotificationPage = { items: Notification[]; nextBefore?: number };

export function useNotificationAccount() {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    return user && [user.accountType, user.role, user.id, user.permissions];
}

export function useUnreadNotifications() {
    const account = useNotificationAccount();
    const unread = useQuery({
        queryKey: [...notificationsKey, "unread", account],
        queryFn: async ({ signal }) => (await api.get<{ count: number }>(notificationsPath + "/unread", { signal })).data.count,
        enabled: Boolean(account),
        retry: false,
        gcTime: 0,
        refetchInterval: notificationRefreshInterval,
    });
    return unread.isSuccess && unread.isFetchedAfterMount ? unread.data : 0;
}
