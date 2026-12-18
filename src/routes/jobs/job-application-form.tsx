import Loading from "@/components/ui/loading";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { api, isApiError } from "@/config/api";
import { requestError, type FormAnswerErrors, type FormAnswers } from "@/routes/forms/api";
import { AnswerForm } from "@/routes/forms/form-preview";
import { notificationsKey } from "@/routes/notifications/api";
import { applicationUpdatesKey, applyForJob, jobApplicationPath, myApplicationPath, myApplicationsKey, myApplicationsPath, studentJobsPath, type ApplicationView } from "./api";

export function JobApplicationFormPage() {
    const { id } = useParams();
    const { state } = useLocation();
    const jobId = Number(id);
    const historyId = Number(state?.applicationId);
    const fromHistory = Number.isSafeInteger(historyId) && historyId > 0;
    return (
        <section className="answer-page">
            <Button variant="ghost" size="sm" className="w-fit" asChild>
                <Link to={fromHistory ? myApplicationPath(historyId) : studentJobsPath}>
                    <ArrowLeft data-icon="inline-start" aria-hidden="true" />{fromHistory ? "Application history" : "Job opportunities"}
                </Link>
            </Button>
            {Number.isSafeInteger(jobId) && jobId > 0
                ? <ApplicationForm key={jobId} jobId={jobId} fromHistory={fromHistory} />
                : <p role="alert">Job opportunity unavailable.</p>}
        </section>
    );
}

function ApplicationForm({ jobId, fromHistory }: { jobId: number; fromHistory: boolean }) {
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const queryClient = useQueryClient();
    const key = ["jobApplication", user?.accountType, user?.role, user?.id, jobId];
    const application = useQuery({
        queryKey: key,
        queryFn: async ({ signal }) => (await api.get<ApplicationView>(jobApplicationPath(jobId), { signal })).data,
        retry: false,
        gcTime: 0,
        refetchOnWindowFocus: false,
    });
    const [versionChanged, setVersionChanged] = useState(false);
    const [updated, setUpdated] = useState(false);
    const [closed, setClosed] = useState(false);
    if (application.isError) {
        return <Alert variant="destructive"><AlertDescription>{requestError(application.error, "Could not load this application.")}</AlertDescription></Alert>;
    }
    if (!application.isSuccess || !application.isFetchedAfterMount) return <Loading label="Loading application form" />;

    const { form, values, appliedAt, jobTitle, company, updatePending } = application.data;
    const notice = (
        <>
            {closed && <Alert role="status"><AlertDescription>Applications closed.</AlertDescription></Alert>}
            {appliedAt && (
                <Alert role="status">
                    <AlertDescription>
                        {updated && !updatePending && "Application updated. "}
                        Application recorded on <time dateTime={appliedAt}>{new Date(appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>.
                        {updatePending && !versionChanged && " Review the current questions and save your answers."}
                        {!fromHistory && <><br /><Link className="underline" to={myApplicationsPath}>My Applications</Link></>}
                    </AlertDescription>
                </Alert>
            )}
        </>
    );
    if (!form) return notice;

    function refreshJobs() {
        void queryClient.invalidateQueries({ queryKey: ["deliveredJobs", user?.id] });
        void queryClient.invalidateQueries({ queryKey: applicationUpdatesKey(user?.id) });
        void queryClient.invalidateQueries({ queryKey: myApplicationsKey(user?.id) });
        void queryClient.invalidateQueries({ queryKey: notificationsKey });
    }
    async function submit(answers: FormAnswers) {
        if (!form) return;
        try {
            const saved = await applyForJob(jobId, { formId: form.id, version: form.version, values: answers, update: updatePending });
            // Read back the stored version and answers, including when another tab submitted first.
            const result = await application.refetch();
            if (!result.isSuccess) queryClient.setQueryData<ApplicationView>(key, { appliedAt: saved.appliedAt, jobTitle, company });
            setUpdated(Boolean(updatePending));
            refreshJobs();
        } catch (error) {
            if (isApiError<FormAnswerErrors>(error)) {
                const code = error.response?.data.code;
                const status = error.response?.status;
                if (code === "version_changed" || code === "no_application_update") {
                    setVersionChanged(true);
                    refreshJobs();
                } else if (code === "applications_closed" || status === 401 || status === 403 || status === 404) {
                    setClosed(code === "applications_closed");
                    await application.refetch();
                    refreshJobs();
                }
            }
            throw error;
        }
    }

    return (
        <div className="answer-card">
            {jobTitle && <p className="mb-3 break-words text-sm font-medium">{jobTitle}{company && " · " + company}</p>}
            <AnswerForm key={`${form.id}:${form.version}:${Boolean(appliedAt)}:${Boolean(updatePending)}`} definition={form.definition}
                publishedVersion={form.version} initialValues={values}
                notice={<>
                    {notice}
                    {versionChanged && (
                        <Alert variant="destructive">
                            <AlertDescription className="flex flex-wrap items-center gap-2">
                                The application form changed.
                                <Button type="button" size="sm" variant="outline" disabled={application.isFetching} onClick={async () => {
                                    const result = await application.refetch();
                                    if (result.isSuccess) setVersionChanged(false);
                                }}>Open current form</Button>
                            </AlertDescription>
                        </Alert>
                    )}
                </>}
                action={versionChanged || (appliedAt && !updatePending) ? undefined : {
                    run: submit,
                    label: updatePending ? "Save updated application" : "Submit application",
                    pendingLabel: "Submitting…",
                    errorMessage: "Could not submit your application. Please try again.",
                }} />
        </div>
    );
}
