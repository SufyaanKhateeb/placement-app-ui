import { expect, test } from "@playwright/test";
import type { SavedAudience } from "../src/routes/jobs/api";

test("browse, compare years, save, edit and publish to a saved audience by keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 850 });
    const saved: SavedAudience[] = [];
    const year = { kind: "number", scale: "calendar" };
    const fields = { email: { kind: "string", scale: "text" }, currentYear: year, graduationYear: year };
    const job = { id: 31, kind: "job", revision: 1, company: "Northstar", title: "Software intern", description: "Join us",
        location: "", contact: "", requirements: "", applicationInstructions: "", applicationRevision: 1 };
    await page.route("**/api/v1/**", async route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        const body = request.postDataJSON();
        let json: unknown = [];
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            json = { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                role: "admin", permissions: ["jobs.publish"], verified: false };
        } else if (path.endsWith("/audiences")) {
            if (body) {
                expect(body.rule.rules[0]).toEqual({ field: "currentYear", op: "eq", other: "graduationYear" });
                saved[0] = { ...body, id: 1 };
                json = saved[0];
            } else json = { saved, fields };
        } else if (path.endsWith("/audiences/preview")) {
            json = { total: body.rule ? 1 : 26, users: [{ id: 1, firstname: "Test", lastname: "Student",
                email: body.page ? "last@example.invalid" : "first@example.invalid", verified: true }] };
        } else if (path.endsWith("/admin/jobs")) json = { items: [job] };
        else if (path.endsWith("/31") || path.endsWith("/draft")) json = job;
        else if (path.endsWith("/audience-preview")) json = { recipientCount: 1 };
        else if (path.endsWith("/publication")) {
            expect(body.audience).toEqual({ verifiedUsers: false, roleIds: [], savedIds: [1] });
            json = { ...job, publishedAt: new Date().toISOString(), savedSnapshot: saved, audience: body.audience, recipientCount: 1 };
        }
        await route.fulfill({ json });
    });
    await page.goto("/admin/jobs");
    await page.getByRole("link", { name: "Audience Builder" }).press("Enter");
    const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
    await expect(page.getByText("26 unique matches")).toBeVisible();
    await page.getByText("How filters work").press("Enter");
    await expect(page.getByText(/Missing values only match/)).toBeVisible();
    await press("Next");
    await expect(page.getByText("last@example.invalid")).toBeVisible();
    await press("Add condition");
    await page.getByLabel("Attribute").selectOption("currentYear");
    await page.getByLabel("Operator").selectOption("eq");
    await page.getByLabel("Compare with").selectOption("graduationYear");
    await press("Add group");
    await expect(page.getByLabel("Combine conditions").last()).toHaveValue("or");
    await expect(page.getByText("Preview your changes before saving.")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await press("Remove group 2");
    await press("Preview matches");
    await expect(page.getByText("1 unique match")).toBeVisible();
    await page.getByLabel("Audience name").fill("Calendar cohort");
    await press("Save audience");
    await expect(page.getByText(/Audience saved/)).toBeVisible();
    await page.reload();
    await page.getByLabel("Saved audience").selectOption({ label: "Calendar cohort" });
    await page.getByLabel("Audience name").fill("Graduating class");
    await expect(page.getByRole("button", { name: "Update audience" })).toBeEnabled();
    await press("Update audience");
    await expect(page.getByText(/Audience saved/)).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.goto("/admin/jobs");
    await page.getByRole("link", { name: /Software intern/ }).press("Enter");
    await page.getByRole("checkbox", { name: "Graduating class" }).press("Space");
    await press("Preview and review");
    await expect(page.getByText("Estimated delivery to 1 student")).toBeVisible();
    await press("Publish post");
    await expect(page.getByText("Delivered to 1 student.")).toBeVisible();
    await expect(page.getByText("Graduating class")).toBeVisible();
});

test("sidebar and mobile drawer share publisher navigation and current page", async ({ page }) => {
    let permissions = ["jobs.publish"];
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            return route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                role: "admin", permissions, verified: true } });
        }
        if (path.endsWith("/audiences")) return route.fulfill({ json: { fields: {}, saved: [] } });
        if (path.endsWith("/preview")) return route.fulfill({ json: { total: 0, users: [] } });
        return route.fulfill({ json: { items: [], count: 1 } });
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/admin/jobs");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    const audiences = nav.getByRole("link", { name: "Audiences" });
    const jobs = nav.getByRole("link", { name: "Manage posts" });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const rail = page.locator(".workspace-rail");
    const toggle = async (action: "Collapse" | "Expand", target: number) => {
        await page.getByRole("button", { name: action + " sidebar" }).press("Enter");
        await expect(rail).toHaveCSS("width", target + "px");
    };
    // Inspect the midpoint without depending on the browser's frame rate.
    await rail.evaluate(element => {
        const pane = document.querySelector(".workspace-main")!;
        element.addEventListener("transitionrun", event => {
            if (event.target !== element || (event as TransitionEvent).propertyName !== "width") return;
            const transition = element.getAnimations().find(a => a instanceof CSSTransition && a.transitionProperty === "width");
            if (!transition) return;
            transition.currentTime = 100;
            const width = element.getBoundingClientRect().width;
            if (Math.abs(width - 126) < 1 && Math.abs(pane.getBoundingClientRect().left - width) < 1) {
                element.dataset.moving = element.dataset.collapsed;
            }
        });
    });
    await toggle("Collapse", 60);
    await expect(rail).toHaveAttribute("data-moving", "true");
    await expect(nav.getByRole("link", { name: "Notifications, 1 unread" })).toBeVisible();
    await audiences.press("Enter");
    await expect(audiences).toHaveAttribute("aria-current", "page");
    await expect(jobs).not.toHaveAttribute("aria-current", "page");
    await toggle("Expand", 192);
    await expect(rail).toHaveAttribute("data-moving", "false");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(rail).toHaveCSS("transition-duration", "0s");
    await toggle("Collapse", 60);
    await toggle("Expand", 192);
    await expect(nav.getByText("Management")).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    const open = page.getByRole("button", { name: "Open navigation" });
    await open.press("Enter");
    await expect(audiences).toHaveAttribute("aria-current", "page");
    await jobs.press("Enter");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page).toHaveURL(/\/admin\/jobs$/);
    permissions = ["jobs.applicants.view"];
    await page.reload();
    await expect(page.getByRole("heading", { name: "Manage posts" })).toBeVisible();
    await open.press("Enter");
    await expect(jobs).toBeVisible();
    await expect(audiences).toHaveCount(0);
});
