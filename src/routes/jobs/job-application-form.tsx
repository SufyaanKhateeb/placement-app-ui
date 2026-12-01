import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api, isApiError } from "@/config/api";
import { requestError, type FormAnswerErrors, type FormAnswers } from "@/routes/forms/api";
import { AnswerForm } from "@/routes/forms/form-preview";
import { applyForJob, jobApplicationPath, studentJobsPath, type ApplicationView } from "./api";

export function JobApplicationFormPage() {
    const { id } = useParams();
    const jobId = Number(id);
    return (
        <section className="answer-page">
            <Button variant="ghost" size="sm" className="w-fit" asChild>
                <Link to={studentJobsPath}><ArrowLeft data-icon="inline-start" aria-hidden="true" />Job opportunities</Link>
            </Button>
            {Number.isSafeInteger(jobId) && jobId > 0
                ? <ApplicationForm key={jobId} jobId={jobId} />
                : <p role="alert">Job opportunity unavailable.</p>}
        </section>
    );
}

function ApplicationForm({ jobId }: { jobId: number }) {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const queryClient = useQueryClient();
    const key = ["jobApplication", user?.id, jobId];
    const application = useQuery({
        queryKey: key,
        queryFn: async ({ signal }) => (await api.get<ApplicationView>(jobApplicationPath(jobId), { signal })).data,
        retry: false,
        gcTime: 0,
        refetchOnWindowFocus: false,
    });
    const [versionChanged, setVersionChanged] = useState(false);
    if (application.isPending) return <p role="status">Loading application form…</p>;
    if (application.isError) {
        return <Alert variant="destructive"><AlertDescription>{requestError(application.error, "Could not load this application.")}</AlertDescription></Alert>;
    }

    const { form, values, appliedAt, jobTitle, company } = application.data;
    const receipt = appliedAt && (
        <Alert role="status">
            <AlertDescription>
                Application recorded on <time dateTime={appliedAt}>{new Date(appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>.
            </AlertDescription>
        </Alert>
    );
    if (!form) return receipt;

    async function submit(answers: FormAnswers) {
        if (!form) return;
        try {
            const saved = await applyForJob(jobId, { formId: form.id, version: form.version, values: answers });
            // Read back the stored version and answers, including when another tab submitted first.
            const result = await application.refetch();
            if (!result.isSuccess) queryClient.setQueryData<ApplicationView>(key, { appliedAt: saved.appliedAt, jobTitle, company });
            void queryClient.invalidateQueries({ queryKey: ["deliveredJobs", user?.id] });
        } catch (error) {
            if (isApiError<FormAnswerErrors>(error) && error.response?.data.code === "version_changed") setVersionChanged(true);
            throw error;
        }
    }

    return (
        <div className="answer-card">
            {jobTitle && <p className="mb-3 break-words text-sm font-medium">{jobTitle}{company && " · " + company}</p>}
            <AnswerForm key={`${form.id}:${form.version}:${Boolean(appliedAt)}`} definition={form.definition}
                publishedVersion={form.version} initialValues={values}
                notice={receipt || (versionChanged && (
                    <Alert variant="destructive">
                        <AlertDescription className="flex flex-wrap items-center gap-2">
                            The application form changed.
                            <Button type="button" size="sm" variant="outline" disabled={application.isFetching} onClick={async () => {
                                const result = await application.refetch();
                                if (result.isSuccess) setVersionChanged(false);
                            }}>Open current form</Button>
                        </AlertDescription>
                    </Alert>
                ))}
                action={appliedAt || versionChanged ? undefined : {
                    run: submit,
                    label: "Submit application",
                    pendingLabel: "Submitting…",
                    errorMessage: "Could not submit your application. Please try again.",
                }} />
        </div>
    );
}
