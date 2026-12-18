import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { applyForJob, jobApplicationPath, myApplicationsPath, type DeliveredJob } from "./api";

export function JobApplication({ job }: { job: DeliveredJob }) {
    const queryClient = useQueryClient();
    const receipt = useRef<HTMLDivElement>(null);
    const application = useMutation({
        mutationFn: () => applyForJob(job.id),
        onSuccess: () => {
            void queryClient.invalidateQueries({ queryKey: [myApplicationsPath] });
            void queryClient.invalidateQueries({ queryKey: ["deliveredJobs"] });
            void queryClient.invalidateQueries({ queryKey: ["deliveredJob"] });
        },
    });
    const appliedAt = application.data?.appliedAt ?? job.appliedAt;
    const selfReported = application.data?.formSelfReported ?? job.formSelfReported;

    useEffect(() => {
        if (application.isSuccess && document.activeElement === document.body) receipt.current?.focus();
    }, [application.isSuccess]);

    return (
        <div className="flex flex-col items-start gap-2">
            {(appliedAt || !job.acceptsApplications) && (
                <div ref={receipt} role="status" tabIndex={-1} className="flex flex-col gap-1 text-sm text-muted-foreground">
                    <div className="flex flex-wrap gap-2">
                        {appliedAt && <Badge variant="secondary">Applied</Badge>}
                        {!job.acceptsApplications && <Badge variant="outline">Closed<span className="sr-only">. Applications closed.</span></Badge>}
                    </div>
                    {appliedAt && <span>{selfReported ? "Self-reported application recorded on " : "Application recorded on "}
                        <time dateTime={appliedAt}>{new Date(appliedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</time>.
                    </span>}
                </div>
            )}
            {!appliedAt && job.acceptsApplications && job.eligibilityReason && (
                <p role="status" className="text-sm text-muted-foreground">{job.eligibilityReason}</p>
            )}
            {!appliedAt && job.acceptsApplications && !job.eligibilityReason && (job.applicationFormId ? (
                <Button asChild><Link to={jobApplicationPath(job.id)}>Apply</Link></Button>
            ) : (
                <Button pending={application.isPending} pendingLabel="Applying…" type="button" disabled={application.isPending} onClick={() => application.mutate()}>
                    Apply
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

export function JobApplicationPreview({ deadline }: { deadline?: string }) {
    if (deadline && new Date(deadline).getTime() <= Date.now()) return <Badge variant="outline">Closed</Badge>;
    return <Button type="button" disabled>Apply</Button>;
}
