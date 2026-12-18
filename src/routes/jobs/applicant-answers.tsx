import Loading from "@/components/ui/loading";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { useGetUserQuery } from "@/auth/queryHooks";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { api } from "@/config/api";
import { requestError } from "@/routes/forms/api";
import { AnswerForm } from "@/routes/forms/form-preview";
import { applicantAnswersPath, type ApplicationView, type Applicant } from "./api";

type AnswerDetail = ApplicationView & Pick<Applicant, "firstName" | "lastName" | "email">;

// The parent route checks jobs.applicants.view before rendering this page.
export function ApplicantAnswersPage() {
    const params = useParams();
    const jobId = Number(params.id);
    const applicantId = Number(params.applicantId);
    const valid = Number.isSafeInteger(applicantId) && applicantId > 0;
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const answers = useQuery({
        queryKey: ["jobApplicantAnswers", user?.accountType, user?.id, jobId, applicantId],
        queryFn: async ({ signal }) => (await api.get<AnswerDetail>(applicantAnswersPath(jobId, applicantId), { signal })).data,
        enabled: valid,
        retry: false,
        gcTime: 0,
    });

    if (!valid || answers.isError) return <Alert variant="destructive">
        <AlertDescription>{valid ? requestError(answers.error, "Could not load answers.") : "Application unavailable."}</AlertDescription>
    </Alert>;
    if (answers.isPending) return <Loading label="Loading answers" />;
    const detail = answers.data;
    return <>
        <header className="min-w-0 space-y-1 break-words">
            <h1 className="text-xl font-semibold tracking-tight">{detail.firstName} {detail.lastName}</h1>
            <p className="text-sm text-muted-foreground">{detail.email}</p>
            <p className="text-sm">{detail.jobTitle} · {detail.company}</p>
            {detail.appliedAt && <p className="text-xs text-muted-foreground">Applied <time dateTime={detail.appliedAt}>
                {new Date(detail.appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}
            </time></p>}
        </header>
        <div className="workspace-panel p-4 sm:p-5">
            {detail.form ? <AnswerForm key={applicantId} definition={detail.form.definition} initialValues={detail.values} />
                : <p className="text-sm text-muted-foreground">No answers submitted.</p>}
        </div>
    </>;
}
