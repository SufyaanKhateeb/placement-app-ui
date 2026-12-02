import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { applyForJob, jobApplicationPath, myApplicationsPath, type DeliveredJob } from "./api";

export function JobApplication({ job }: { job: DeliveredJob }) {
    const queryClient = useQueryClient();
    const application = useMutation({
        mutationFn: () => applyForJob(job.id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: [myApplicationsPath] });
        },
    });
    const appliedAt = application.data?.appliedAt ?? job.appliedAt;
    const selfReported = application.data?.formSelfReported ?? job.formSelfReported;

    return (
        <div className="flex flex-col items-start gap-2">
            <div role="status" className="text-sm text-muted-foreground">
                {appliedAt && (
                    <>{selfReported ? "Self-reported application recorded on " : "Application recorded on "}
                        <time dateTime={appliedAt}>{new Date(appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>.</>
                )}
                {!appliedAt && !job.acceptsApplications && "Applications closed."}
            </div>
            {!appliedAt && job.acceptsApplications && (job.applicationFormId ? (
                <Button asChild><Link to={jobApplicationPath(job.id)}>Apply</Link></Button>
            ) : (
                <Button type="button" disabled={application.isPending} onClick={() => application.mutate()}>
                    {application.isPending ? "Applying…" : "Apply"}
                </Button>
            ))}
            {application.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(application.error, "Could not record your application.")}</AlertDescription>
                </Alert>
            )}
        </div>
    );
}
