import { useQuery } from "@tanstack/react-query";
import { api } from "@/config/api";
import type { RoleChoice } from "@/routes/forms/api";

export const manageJobsPath = "/admin/jobs";
export const studentJobsPath = "/jobs";
export const adminJobsKey = ["adminJobs"] as const;

export type PostKind = "post" | "job";

export type JobDraft = {
    kind: PostKind;
    location: string;
    company: string;
    title: string;
    description: string;
    requirements: string;
    deadline?: string;
    contact: string;
    applicationInstructions: string;
};

export type Job = JobDraft & { id: number; publishedAt?: string };
export type JobAudience = { verifiedUsers: boolean; roleIds: number[] };
export type AdminJob = Job & { revision: number; recipientCount: number; audience?: JobAudience };
export type JobPage<T> = { items: T[]; nextBefore?: number };

export const jobDetailKey = (id: number) => ["adminJob", id] as const;
export const adminJobPath = (id: number) => manageJobsPath + "/" + id;

export function recipientLabel(count: number) {
    return new Intl.NumberFormat().format(count) + (count === 1 ? " student" : " students");
}

export async function listJobs<T extends Job>(path: string, before: number | undefined, signal: AbortSignal) {
    return (await api.get<JobPage<T>>(path, { params: { before }, signal })).data;
}
export const audienceRolesKey = ["jobAudienceRoles"] as const;

export async function getAudienceRoles(signal: AbortSignal) {
    return (await api.get<RoleChoice[]>(manageJobsPath + "/audience-roles", { signal })).data;
}

export function useAudienceEstimate(audience: JobAudience) {
    return useQuery({
        queryKey: ["jobAudienceEstimate", audience],
        queryFn: async ({ signal }) => (await api.post<{ recipientCount: number }>(
            manageJobsPath + "/audience-preview", audience, { signal },
        )).data,
        enabled: audience.verifiedUsers || audience.roleIds.length > 0,
        retry: false,
        staleTime: 0,
    });
}
