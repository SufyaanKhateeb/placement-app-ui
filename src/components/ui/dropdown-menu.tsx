import { Menu } from "@base-ui/react/menu"

import { cn } from "@/lib/utils"

const DropdownMenu = Menu.Root
const DropdownMenuTrigger = Menu.Trigger
const DropdownMenuGroup = Menu.Group

type Styled<Props> = Omit<Props, "className"> & { className?: string }
type DropdownMenuContentProps = Styled<Menu.Popup.Props> &
  Pick<Menu.Positioner.Props, "align" | "alignOffset" | "side" | "sideOffset">

function DropdownMenuContent({
  align = "start",
  alignOffset = 0,
  side = "bottom",
  sideOffset = 4,
  className,
  ...props
}: DropdownMenuContentProps) {
  return (
    <Menu.Portal>
      <Menu.Positioner align={align} alignOffset={alignOffset} side={side} sideOffset={sideOffset}
        className="isolate z-50 outline-none">
        <Menu.Popup
          data-slot="dropdown-menu-content"
          className={cn(
            "max-h-[var(--available-height)] w-32 max-w-[var(--available-width)] origin-[var(--transform-origin)] overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none",
            "motion-safe:data-[open]:animate-in motion-safe:data-[open]:fade-in-0 motion-safe:data-[open]:zoom-in-95 motion-safe:data-[closed]:animate-out motion-safe:data-[closed]:fade-out-0 motion-safe:data-[closed]:zoom-out-95 duration-100",
            className
          )}
          {...props}
        />
      </Menu.Positioner>
    </Menu.Portal>
  )
}

const itemClass = "relative flex cursor-default select-none items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50"

function DropdownMenuItem({ className, ...props }: Styled<Menu.Item.Props>) {
  return <Menu.Item data-slot="dropdown-menu-item" className={cn(itemClass, className)} {...props} />
}

function DropdownMenuLinkItem({ className, ...props }: Styled<Menu.LinkItem.Props>) {
  return <Menu.LinkItem data-slot="dropdown-menu-link-item" closeOnClick className={cn(itemClass, className)} {...props} />
}

function DropdownMenuLabel({ className, ...props }: Styled<Menu.GroupLabel.Props>) {
  return <Menu.GroupLabel data-slot="dropdown-menu-label" className={cn("px-1.5 py-1 text-xs font-medium text-muted-foreground", className)} {...props} />
}

function DropdownMenuSeparator({ className, ...props }: Styled<Menu.Separator.Props>) {
  return <Menu.Separator data-slot="dropdown-menu-separator" className={cn("-mx-1 my-1 h-px bg-border", className)} {...props} />
}

export {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuLinkItem, DropdownMenuSeparator, DropdownMenuTrigger,
}
