import { Link } from "react-router-dom";
import { Icons } from "@/components/icons";

export function MainNav() {
    return (
        <Link to="/" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
            <Icons.logo className="size-6 shrink-0" />
            <span className="truncate">Placement App</span>
        </Link>
    );
}
