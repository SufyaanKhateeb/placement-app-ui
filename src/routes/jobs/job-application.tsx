import { useMutation } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useId } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requestError } from "@/routes/forms/api";
import { applyForJob, type DeliveredJob } from "./api";

export function JobApplication({ job }: { job: DeliveredJob }) {
    const help = useId();
    const formUrl = job.applicationFormUrl;
    const application = useMutation({ mutationFn: () => applyForJob(job.id, formUrl) });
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
            {!appliedAt && job.acceptsApplications && (formUrl ? (
                <>
                    <p id={help} className="text-sm text-muted-foreground">
                        Apply opens Google Forms in a new tab. Submit the form there, then return here to confirm your submission.
                    </p>
                    <div className="flex flex-wrap gap-2">
                        <Button asChild>
                            <a href={formUrl} target="_blank" rel="noopener noreferrer" aria-describedby={help}>
                                Apply<ExternalLink data-icon="inline-end" aria-hidden="true" />
                            </a>
                        </Button>
                        <Button type="button" variant="outline" disabled={application.isPending} onClick={() => application.mutate()}>
                            {application.isPending ? "Confirming…" : "I submitted the form"}
                        </Button>
                    </div>
                </>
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
