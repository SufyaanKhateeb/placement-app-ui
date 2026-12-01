import { useQuery } from "@tanstack/react-query";
import { api } from "@/config/api";
import type { RoleChoice } from "@/routes/forms/api";

export const manageJobsPath = "/admin/jobs";
export const studentJobsPath = "/jobs";
export const adminJobsKey = ["adminJobs"] as const;

export type PostKind = "post" | "job";

export type ApplicationDetails = {
    applicationInstructions: string;
    applicationFormUrl?: string;
};

export type JobDraft = ApplicationDetails & {
    kind: PostKind;
    location: string;
    company: string;
    title: string;
    description: string;
    requirements: string;
    deadline?: string;
    contact: string;
};

export type Job = JobDraft & { id: number; publishedAt?: string };
export type ApplicationReceipt = { appliedAt: string; formSelfReported?: boolean };
export type DeliveredJob = Job & Partial<ApplicationReceipt> & { acceptsApplications: boolean };
export type Applicant = ApplicationReceipt & { id: number; userId: number; firstName: string; lastName: string; email: string };
export type JobAudience = { verifiedUsers: boolean; roleIds: number[] };
export type AdminJob = Job & { revision: number; applicationRevision: number; recipientCount: number; audience?: JobAudience };
export type JobPage<T> = { items: T[]; nextBefore?: number };

export const jobDetailKey = (id: number) => ["adminJob", id] as const;
export const adminJobPath = (id: number) => manageJobsPath + "/" + id;
export const jobApplicantsPath = (id: number) => adminJobPath(id) + "/applicants";

export function validApplicationForm(value?: string) {
    const url = value?.trim() ?? "";
    if (!url) return true;
    return url.length <= 2048 && !/%(?![\da-f]{2})/i.test(url) &&
        /^https:\/\/(forms\.gle\/[A-Za-z0-9_-]+|docs\.google\.com\/forms\/(u\/\d+\/)?d\/(e\/)?[A-Za-z0-9_-]+\/viewform)\/?(\?[A-Za-z0-9._~!$&'()*+,;=:@/?%+-]*)?$/.test(url);
}

export async function applyForJob(id: number, submittedFormUrl?: string) {
    return (await api.put<ApplicationReceipt>(studentJobsPath + "/" + id + "/application",
        submittedFormUrl ? { submittedFormUrl } : undefined)).data;
}

export async function listApplicants(id: number, before: number | undefined, signal: AbortSignal) {
    return (await api.get<JobPage<Applicant> & { title: string; company: string }>(
        jobApplicantsPath(id), { params: { before }, signal },
    )).data;
}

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
