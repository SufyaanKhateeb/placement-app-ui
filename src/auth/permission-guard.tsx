import Loading from "@/components/ui/loading";
import type { PropsWithChildren } from "react";
import { Link, Navigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useGetUserQuery } from "./queryHooks";

export function PermissionGuard({ permission, admin = false, children }: PropsWithChildren<{ permission: string | string[]; admin?: boolean }>) {
    const { data: user, isPending } = useGetUserQuery({ queryKey: ["getUser"] });
    if (isPending) return <Loading label="Checking your session" />;
    if (!user) return <Navigate to="/admin/login" replace />;
    const allowed = (typeof permission === "string" ? [permission] : permission).some(key => user.permissions.includes(key));
    if ((!admin || user.role === "admin") && allowed) return children;

    return (
        <section className="workspace-page max-w-lg">
            <h1 className="text-xl font-semibold">Access required</h1>
            <p className="text-sm text-muted-foreground">Your account does not have permission to open this page.</p>
            <Button className="w-fit" asChild><Link to="/">Return home</Link></Button>
        </section>
    );
}
