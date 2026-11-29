import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { setIsAuthenticated } from "@/auth/auth-actions";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { useLogoutMutation } from "@/routes/logout/queryHooks";
import { Avatar, AvatarFallback } from "./ui/avatar";
import { Button } from "./ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLinkItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "./ui/dropdown-menu";

export default function ProfileButton() {
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { data: user } = useGetUserQuery({ queryKey: ["getUser"] });
    const logout = useLogoutMutation({
        onSuccess: async () => {
            await queryClient.cancelQueries({ queryKey: ["getUser"] });
            setIsAuthenticated(false);
            queryClient.setQueryData(["getUser"], null);
            queryClient.removeQueries({ queryKey: ["adminForm"] });
            queryClient.removeQueries({ queryKey: ["adminForms"] });
            queryClient.removeQueries({ queryKey: ["publishedForms"] });
            queryClient.removeQueries({ queryKey: ["adminSubmissions"] });
            queryClient.removeQueries({ queryKey: ["access"] });
            navigate("/", { replace: true });
        },
    });

    if (!user) return null;

    const initials = (user.firstName.charAt(0) + user.lastName.charAt(0)).toUpperCase();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" />} aria-label="Account menu">
                <Avatar className="size-8"><AvatarFallback>{initials || "?"}</AvatarFallback></Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
                <div className="px-2 py-1.5 text-sm font-semibold [overflow-wrap:anywhere]">{user.email}</div>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    {user.permissions.includes(permissions.browseForms) && (
                        <DropdownMenuLinkItem render={<Link to="/forms" />}>Forms</DropdownMenuLinkItem>
                    )}
                    {user.permissions.includes(permissions.manageForms) && (
                        <DropdownMenuLinkItem render={<Link to="/admin/forms" />}>Manage forms</DropdownMenuLinkItem>
                    )}
                    <DropdownMenuLinkItem render={<Link to={user.role === "admin" ? "/admin" : "/account"} />}>
                        {user.role === "admin" ? "Admin account" : "Account"}
                    </DropdownMenuLinkItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuItem disabled={logout.isPending} onClick={() => logout.mutate()}>Sign out</DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
