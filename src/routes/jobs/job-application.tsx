import { useMutation } from "@tanstack/react-query";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { applyForJob, type DeliveredJob } from "./api";

export function JobApplication({ job }: { job: DeliveredJob }) {
    const application = useMutation({ mutationFn: () => applyForJob(job.id) });
    const appliedAt = application.data?.appliedAt ?? job.appliedAt;

    return (
        <div className="flex flex-col items-start gap-2">
            <div role="status" className="text-sm text-muted-foreground">
                {appliedAt && (
                    <>Application recorded on <time dateTime={appliedAt}>{new Date(appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>.</>
                )}
                {!appliedAt && !job.acceptsApplications && "Applications closed."}
            </div>
            {!appliedAt && job.acceptsApplications && (
                <Button type="button" disabled={application.isPending} onClick={() => application.mutate()}>
                    {application.isPending ? "Applying…" : "Apply"}
                </Button>
            )}
            {application.isError && (
                <Alert variant="destructive">
                    <AlertDescription>{requestError(application.error, "Could not record your application.")}</AlertDescription>
                </Alert>
            )}
        </div>
    );
}
