import { Link } from "react-router-dom";
import { Icons } from "@/components/icons";
import { cn } from "@/lib/utils";

export function MainNav({ compact = false, sidebar = false }: { compact?: boolean; sidebar?: boolean }) {
    return (
        <Link to="/" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
            <Icons.logo className={cn("shrink-0", sidebar || compact ? "size-[22px]" : "size-6")} />
            <span className={cn("truncate", compact && "max-[359px]:sr-only")}>Placement App</span>
        </Link>
    );
}
