import { useQuery } from "@tanstack/react-query";
import { api } from "@/config/api";
import type { FormAnswers, FormDefinition, PublishedForm, RoleChoice } from "@/routes/forms/api";

export const manageJobsPath = "/admin/jobs";
export const studentJobsPath = "/jobs";
export const myApplicationsPath = "/my-applications";
export const myApplicationPath = (id: number) => myApplicationsPath + "/" + id;
export const myApplicationsKey = (userId: number | undefined) => [myApplicationsPath, userId] as const;
export const applicationUpdatesPath = studentJobsPath + "/application-updates";
export const applicationUpdatesKey = (userId?: number) => ["applicationUpdates", userId] as const;
export const adminJobsKey = ["adminJobs"] as const;

export type PostKind = "post" | "job";

export type ApplicationFormSelection = {
    applicationFormId?: number;
    applicationFormVersion?: number;
};

export type ApplicationDetails = ApplicationFormSelection & {
    applicationInstructions: string;
};

export type JobDraft = ApplicationDetails & {
    kind: PostKind;
    location: string;
    company: string;
    sourceDomain?: string;
    academicSource?: string;
    minimumCgpa?: number;
    gradingScale?: number;
    noActiveBacklogs?: boolean;
    title: string;
    description: string;
    requirements: string;
    deadline?: string;
    contact: string;
};

export type Job = JobDraft & { id: number; publishedAt?: string };
export type ApplicationReceipt = { appliedAt: string; formSelfReported?: boolean };
export type StudentApplication = ApplicationReceipt & Pick<Job, "id" | "title" | "company"> & {
    jobId: number;
    acceptsApplications: boolean;
    updatePending: boolean;
};
export type ApplicationSubmission = {
    id: number;
    kind: "retained" | "initial" | "update";
    submittedAt?: string;
    definition?: FormDefinition;
    values?: FormAnswers;
};
export type StudentApplicationHistory = StudentApplication & { submissions: ApplicationSubmission[] };
export type DeliveredJob = Job & Partial<ApplicationReceipt> & { acceptsApplications: boolean; eligibilityReason?: string };
export type Applicant = ApplicationReceipt & { id: number; userId: number; firstName: string; lastName: string; email: string; hasAnswers?: boolean };
export type ApplicationView = { appliedAt?: string; form?: PublishedForm; values?: FormAnswers; jobTitle?: string; company?: string; updatePending?: boolean };
export type PendingApplicationUpdate = Pick<Job, "id" | "title" | "company">;
export type ApplicationFormChoice = { id: number; title: string; version: number };
export type JobAudience = { verifiedUsers: boolean; roleIds: number[]; savedIds?: number[] };
export type AdminJob = Job & { revision: number; applicationRevision: number; recipientCount: number; savedSnapshot?: SavedAudience[]; audience?: JobAudience };
export type JobPage<T> = { items: T[]; nextBefore?: number };

export const jobDetailKey = (id: number) => ["adminJob", id] as const;
export const adminJobPath = (id: number) => manageJobsPath + "/" + id;
export const jobApplicantsPath = (id: number) => adminJobPath(id) + "/applicants";
export const applicantAnswersPath = (jobId: number, applicantId: number) => jobApplicantsPath(jobId) + "/" + applicantId + "/answers";
export const studentJobPath = (id: number) => studentJobsPath + "/" + id;
export const jobCompanyIconPath = (id: number) => studentJobPath(id) + "/company-icon";
export const previewCompanyIconPath = (domain?: string) => domain
    ? manageJobsPath + "/company-icon?" + new URLSearchParams({ domain })
    : undefined;
export const jobApplicationPath = (id: number) => studentJobPath(id) + "/application";
export const applicationFormsPath = manageJobsPath + "/application-forms";

export async function applyForJob(id: number, application?: { formId: number; version: number; values: FormAnswers; update?: boolean }) {
    return (await api.put<ApplicationReceipt>(jobApplicationPath(id), application)).data;
}

export async function listApplicants(id: number, before: number | undefined, signal: AbortSignal, q: string) {
    return (await api.get<JobPage<Applicant> & { title: string; company: string }>(
        jobApplicantsPath(id), { params: { before, q: q || undefined }, signal },
    )).data;
}

export function recipientLabel(count: number) {
    return new Intl.NumberFormat().format(count) + (count === 1 ? " student" : " students");
}

export async function listJobs<T>(path: string, before: number | undefined, signal: AbortSignal, q?: string) {
    return (await api.get<JobPage<T>>(path, { params: { before, q }, signal })).data;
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
        enabled: audience.verifiedUsers || audience.roleIds.length > 0 || !!audience.savedIds?.length,
        retry: false,
        staleTime: 0,
    });
}

export type Rule = { field: string; op: string; value?: string; other?: string } | { join: "and" | "or"; rules: Rule[] };
export type SavedAudience = { id: number; name: string; rule: Rule };
export type Fields = Record<string, { kind: "number" | "boolean" | "date" | "string"; scale: string }>;
export const audiencesPath = manageJobsPath + "/audiences";

export function useAudiences(enabled = true) {
    return useQuery({
        queryKey: [audiencesPath],
        queryFn: async ({ signal }) => (await api.get<{ fields: Fields; saved: SavedAudience[] }>(audiencesPath, { signal })).data,
        enabled,
        retry: false,
    });
}
