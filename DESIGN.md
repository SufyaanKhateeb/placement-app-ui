# Placement App design

## Live reference

Inspected the signed-in [Linear Documents workspace](https://linear.app/placement-app/documents/activity) on November 24, 2026. Switched between Recent and My documents, then opened [Projects](https://linear.app/placement-app/projects/all) and returned to Documents.

- The navigation and workspace identity stayed in place. The content pane held its own title and actions, followed immediately by view controls.
- The Projects rows ran across the pane with short headers and aligned metadata. The list used the main surface directly.
- Documents used a centered empty state with one clear action. The empty state, title, and controls had different visual weight.
- Dark surfaces were close in tone. Muted text lowered the emphasis on metadata, and the active destination used a shallow fill. Accent color appeared sparingly.

The browser inspection established which regions persisted across desktop views. Animation curves and timings were unmeasured.

## Placement App visual system

Use a 192px navigation rail that collapses to 60px on authenticated desktop views, with the workspace brand at the top and account and theme controls at the bottom. The content pane sits next to it with an 8px inset on the outer edges. The public layout and mobile workspace use a top bar. Use the shared workspace inset for page edges and the breadcrumb, 20px on desktop and 16px on mobile. Keep signed-in page containers full width. The mobile navigation opens in a sheet built on UI SDK Dialog.

Group destinations under Workspace, Management and Settings, following the [shadcn sidebar blocks](https://ui.shadcn.com/blocks/sidebar). Keep permission checks and link order identical in the mobile drawer and desktop rail. The footer contains one account button. Align its avatar with the navigation icons. Show the full name, email and compact theme choices inside the account menu.

Placement App uses the Shadcnblocks Linear theme. Light mode uses a soft indigo primary action and near-white surfaces. Dark mode uses a near-white primary action, darker surfaces, and indigo secondary accents. The workspace perimeter uses the theme sidebar color. Indigo buttons use white text in both themes. Link colors stay independent of button fills. The signed-in navigation uses the favicon at 22px with an 8px gap before the name. [Shadcnblocks Linear theme](https://www.shadcnblocks.com/theme/linear)

Use Inter for app text and a 4px spacing base. Directory titles are 20px, row text is 14px, and metadata is 12px. Forms, Manage forms, and Submissions share a toolbar with search, status filters where applicable, result count, and List and Block views. List rows are at least 44px tall, with aligned metadata on desktop and status beneath the title on mobile. Blocks show the same records and use the same active filters. Put student forms returned for changes above the other forms in the unfiltered status view.

Use the shared components in `src/components/ui`. Shared controls use Vercel UI SDK and Base UI primitives with the app’s semantic theme tokens. Keep the primary action in the view it changes. Use semantic colors, visible focus indicators, and explicit text for draft and publication states. Keep form label and error text associated with its input.

## Updating the theme

Edit the semantic CSS variables in `src/index.css`. The `:root` block supplies the light palette and `.dark` overrides it. Keep background and foreground pairs together, such as `--primary` and `--primary-foreground`. Each variable takes a complete CSS color, so values such as `oklch(...)`, `hsl(...)`, and hex colors work directly. The sidebar tokens can be set independently from the workspace canvas. [shadcn theming](https://ui.shadcn.com/docs/theming)

The app uses Tailwind 3.4. `theme.extend.colors` in `tailwind.config.js` exposes the variables as utilities and supports modifiers such as `bg-primary/90`. For a theme from the current shadcn guide, copy the color values from its `:root` and `.dark` blocks and keep the app's `workspace`, `success`, `link`, and `destructive-foreground` roles. The guide's `@theme inline` mappings belong to Tailwind 4. [Tailwind 3 color configuration](https://v3.tailwindcss.com/docs/customizing-colors#using-css-variables)

## Community references

- [blocks.so login](https://blocks.so/login/login-02) and [21st.dev sign-in](https://21st.dev/@prebuiltui/components/login-form) show a compact sign-in stack with Google and email kept visually distinct. Placement App adds a visible User/Admin route switch and preserves the email option if Google availability cannot be checked.
- [Connected Accounts preview](https://www.shadcn.io/view/settings/connected-accounts) and the [password toggle preview](https://www.shadcn.io/examples/input-password-with-toggle) inform the account status row, password reveal, and inline connection feedback.
- [shadcn Field](https://ui.shadcn.com/docs/components/field) and [ReUI Filters](https://reui.io/docs/components/base/filters) cover form feedback and list controls. Published forms keep the title and instructions above the fields, show feedback next to its subject, and separate the submit action from the final field. Directory filters use the same toolbar in both layouts.
- [Transitions.dev](https://transitions.dev/) provides reduced-motion and state-change examples. Use text and color for sign-in, validation, and connection progress and errors.

## Motion

Use a 120ms ease-out opacity change from 85% to full opacity for route content and the editor/preview switch. The duration and curve are Placement App choices. Keep the rail still during route changes. When explicitly toggled, transition its width and controls together over 200ms linear and skip the transition for reduced motion. Cancel an interrupted route transition and skip the entrance when reduced motion is requested.

## Signed-in pages

The [shadcn dashboard block](https://ui.shadcn.com/blocks) informs the arrangement of the sidebar, page header, summary cards, chart and recent records. The desktop bar uses the same permission-filtered destinations as the mobile drawer. Open Go to page with Command K or Control K. Use arrow keys to move between matches, Enter to navigate and Escape to close.

Keep the first action visible on small displays. Collapse the three dashboard cards into compact rows. Mark partial counts when the API has another page. Use a separate loading state and retry action when data is unavailable. Hide examples on signed-in routes.

Use a short 160ms fade and 4px rise for newly mounted panels and the page switcher. Delivery bars grow from the left over 350ms. Preserve the theme’s existing 120ms view transition. Skip these animations under reduced motion.

## Loading states

Follow the [shadcn spinner examples](https://ui.shadcn.com/docs/components/base/spinner). Use the shared Loading component for a page or section and name the pending work with its accessible label. Use a small Spinner inside field descriptions. Buttons use pending to display a leading spinner and pendingLabel to replace an idle icon and label with a short description of the action. Keep the label visible when the action would otherwise be unclear. Reduced motion keeps the icon still.
