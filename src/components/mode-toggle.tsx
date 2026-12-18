import { Check, ChevronRight, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/theme-provider";

const modes = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
] as const;

export function ModeToggle({ sidebar = false }: { sidebar?: boolean }) {
    const { theme, setTheme } = useTheme();
    const current = modes.find(mode => mode.value === theme) ?? modes[2];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" />} aria-label="Toggle theme"
                aria-description={current.label} title={"Theme: " + current.label}>
                {sidebar ? <>
                    <span className="grid size-8 shrink-0 place-items-center">
                        <current.icon key={theme} aria-hidden className="size-4 text-muted-foreground motion-safe:animate-in motion-safe:zoom-in-75" />
                    </span>
                    <span className="rail-footer-label">
                        <span className="flex-1">Theme</span>
                        <span className="text-xs text-muted-foreground">{current.label}</span>
                        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                    </span>
                </> : <>
                    <Sun data-icon="inline-start" aria-hidden className="rotate-0 scale-100 motion-safe:transition-all dark:-rotate-90 dark:scale-0" />
                    <Moon data-icon="inline-start" aria-hidden className="absolute rotate-90 scale-0 motion-safe:transition-all dark:rotate-0 dark:scale-100" />
                </>}
            </DropdownMenuTrigger>
            <DropdownMenuContent side={sidebar ? "right" : "bottom"} align="end" sideOffset={sidebar ? 12 : 8} className={sidebar ? "w-40" : undefined}>
                <DropdownMenuGroup>
                    {modes.map(({ value, label, icon: Icon }) => (
                        <DropdownMenuItem key={value} aria-current={theme === value} onClick={() => setTheme(value)} className="gap-2 px-2 py-2">
                            <Icon aria-hidden className="size-4 text-muted-foreground" />{label}
                            {theme === value && <Check aria-hidden className="ml-auto size-4" />}
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
