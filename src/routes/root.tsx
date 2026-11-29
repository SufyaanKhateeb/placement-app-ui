import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuthStore } from "@/auth/auth-store";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import ShapesAnimation from "@/components/root-ui/shapes-animation";
import { Button } from "@/components/ui/button";

export default function Root() {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    const signingIn = useAuthStore(store => store.isAuthenticated);
    const managesForms = user?.permissions.includes(permissions.manageForms);
    const browsesForms = user?.permissions.includes(permissions.browseForms);

    return (
        <section className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
            <div className="relative isolate flex min-h-[min(32rem,65svh)] flex-col items-center justify-center overflow-hidden rounded-xl bg-background px-5 py-12 text-center sm:px-8 lg:py-20">
                <ShapesAnimation />
                <div className="relative flex max-w-2xl flex-col items-center gap-6">
                    <div className="flex flex-col gap-3">
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl lg:text-6xl">Training &amp; Placements</h1>
                        <p className="text-sm text-muted-foreground sm:text-base">
                            {managesForms ? "Manage drafts and publish forms for users." : "Find forms published for you."}
                        </p>
                    </div>
                    {!isPending && (user || !signingIn) && (
                        <div className="flex flex-wrap justify-center gap-2.5">
                            {user ? (
                                <>
                                    {managesForms && <Button asChild><Link to="/admin/forms">Manage forms</Link></Button>}
                                    {browsesForms && (
                                        <Button variant={managesForms ? "outline" : "default"} asChild>
                                            <Link to="/forms">Browse forms</Link>
                                        </Button>
                                    )}
                                </>
                            ) : (
                                <>
                                    <Button className="gap-2" asChild>
                                        <Link to="/login">Sign in to view forms <ArrowRight data-icon="inline-end" aria-hidden="true" /></Link>
                                    </Button>
                                    <Button variant="outline" asChild><Link to="/register">Create account</Link></Button>
                                    <Button variant="ghost" asChild><Link to="/admin/login">Admin sign-in</Link></Button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
