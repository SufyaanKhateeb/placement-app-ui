import { Check, Monitor, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useTheme } from "@/components/theme-provider";

const modes = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
] as const;

export function ThemeOptions({ compact = false }: { compact?: boolean }) {
    const { theme, setTheme } = useTheme();
    return (
        <DropdownMenuGroup className={compact ? "flex items-center gap-1 px-1" : undefined}>
            {compact && <DropdownMenuLabel className="mr-auto text-sm text-foreground">Theme</DropdownMenuLabel>}
            {modes.map(({ value, label, icon: Icon }) => (
                <DropdownMenuItem key={value} aria-current={theme === value} onClick={() => setTheme(value)}
                    title={compact ? label : undefined} aria-label={label}
                    className={compact
                        ? "size-8 justify-center text-muted-foreground aria-[current=true]:bg-muted aria-[current=true]:text-link"
                        : "gap-2 px-2 py-2"}>
                    <Icon aria-hidden className="size-4" />
                    {!compact && label}
                    {!compact && theme === value && <Check aria-hidden className="ml-auto size-4" />}
                </DropdownMenuItem>
            ))}
        </DropdownMenuGroup>
    );
}

export function ModeToggle() {
    const { theme } = useTheme();
    const current = modes.find(mode => mode.value === theme) ?? modes[2];

    return (
        <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" size="icon" />} aria-label="Toggle theme"
                aria-description={current.label} title={"Theme: " + current.label}>
                <Sun data-icon="inline-start" aria-hidden className="rotate-0 scale-100 motion-safe:transition-all dark:-rotate-90 dark:scale-0" />
                <Moon data-icon="inline-start" aria-hidden className="absolute rotate-90 scale-0 motion-safe:transition-all dark:rotate-0 dark:scale-100" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8}>
                <ThemeOptions />
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
