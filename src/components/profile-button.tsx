import { ChevronsUpDown, ClipboardList, FileText, LogOut, UserRound } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { setIsAuthenticated } from "@/auth/auth-actions";
import { permissions } from "@/auth/permissions";
import { useGetUserQuery } from "@/auth/queryHooks";
import { useLogoutMutation } from "@/routes/logout/queryHooks";
import { ThemeOptions } from "./mode-toggle";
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

export default function ProfileButton({ sidebar = false }: { sidebar?: boolean }) {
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
    const name = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
    const avatar = (compact = false) => (
        <Avatar className={compact ? "size-7 rounded-md" : "size-8 rounded-lg"} aria-hidden="true">
            <AvatarFallback className="rounded-[inherit] bg-link/10 text-xs font-semibold text-link">{initials || <UserRound className="size-4" />}</AvatarFallback>
        </Avatar>
    );

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={<Button variant="ghost" size="icon" />}
                aria-label="Account menu" aria-description={name} title={name}>
                {avatar(sidebar)}
                {sidebar && <span className="rail-footer-label">
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium leading-4">{name}</span>
                        <span className="block text-xs leading-4 text-muted-foreground">{user.role === "admin" ? "Admin" : "Student"}</span>
                    </span>
                    <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </span>}
            </DropdownMenuTrigger>
            <DropdownMenuContent side={sidebar ? "right" : "bottom"} align="end" sideOffset={sidebar ? 12 : 8} className="w-64 rounded-xl p-1.5">
                <div className="flex items-center gap-2 px-2 py-2">
                    {avatar()}
                    <div className="min-w-0 [overflow-wrap:anywhere]">
                        <div className="text-sm font-medium">{name}</div>
                        <div className="text-xs text-muted-foreground">{user.email}</div>
                    </div>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuGroup>
                    <DropdownMenuLinkItem className="gap-2 px-2 py-2" render={<Link to={user.role === "admin" ? "/admin" : "/account"} />}>
                        <UserRound aria-hidden className="size-4" />{user.role === "admin" ? "Admin account" : "Account"}
                    </DropdownMenuLinkItem>
                    {user.permissions.includes(permissions.browseForms) && (
                        <DropdownMenuLinkItem className="gap-2 px-2 py-2" render={<Link to="/forms" />}>
                            <FileText aria-hidden className="size-4" />Forms
                        </DropdownMenuLinkItem>
                    )}
                    {user.permissions.includes(permissions.manageForms) && (
                        <DropdownMenuLinkItem className="gap-2 px-2 py-2" render={<Link to="/admin/forms" />}>
                            <ClipboardList aria-hidden className="size-4" />Manage forms
                        </DropdownMenuLinkItem>
                    )}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {sidebar && <>
                    <ThemeOptions compact />
                    <DropdownMenuSeparator />
                </>}
                <DropdownMenuGroup>
                    <DropdownMenuItem className="gap-2 px-2 py-2" disabled={logout.isPending} onClick={() => logout.mutate()}>
                        <LogOut aria-hidden className="size-4" />Sign out
                    </DropdownMenuItem>
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
