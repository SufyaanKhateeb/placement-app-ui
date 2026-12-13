import { GraduationCap } from "lucide-react";
import { Link } from "react-router-dom";
import { Icons } from "@/components/icons";
import { cn } from "@/lib/utils";

export function MainNav({ compact = false, sidebar = false, collapsed = false }: { compact?: boolean; sidebar?: boolean; collapsed?: boolean }) {
    return (
        <Link to="/" className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
            {sidebar || compact ? <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap aria-hidden className="size-[18px]" />
            </span> : <Icons.logo className="size-6 shrink-0" />}
            <span className={cn("truncate", collapsed && "sr-only", compact && "max-[359px]:sr-only")}>Placement App</span>
        </Link>
    );
}
