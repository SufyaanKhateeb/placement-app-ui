import { expect, test, type Page } from "@playwright/test";

async function signInWithFixture(page: Page, role: "user" | "admin", permissions: string[]) {
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        return route.fulfill({ json: path.endsWith("/users/me")
            ? { id: 7, firstName: "Test", lastName: "User", email: "user@example.invalid", role, permissions, verified: true }
            : {} });
    });
}

async function chooseStatus(page: Page, status: string) {
    await page.getByRole("combobox", { name: "Filter by status" }).press("Enter");
    await page.getByRole("option", { name: status, exact: true }).click();
}

test("students can combine search and status while switching between list and blocks", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signInWithFixture(page, "user", ["forms.browse", "submissions.own"]);
    await page.route("**/api/v1/forms", route => route.fulfill({ json: [
        { id: 41, title: "Placement registration", publishedVersion: 2, submissionStatus: "changes_requested" },
        { id: 42, title: "Placement orientation", publishedVersion: 1, submissionStatus: "approved" },
        { id: 43, title: "Resume review", publishedVersion: 1, submissionStatus: "approved" },
    ] }));
    await page.goto("/forms");
    await expect(page.getByRole("region", { name: "Needs your attention" })
        .getByRole("link", { name: /Placement registration.*Revise/ })).toBeVisible();

    const search = page.getByRole("textbox", { name: "Search forms" });
    await search.fill("Placement");
    await chooseStatus(page, "Approved");
    await page.getByRole("button", { name: "Block view" }).press("Enter");
    await expect(page.getByRole("button", { name: "Block view" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('[data-view="blocks"]').getByRole("link")).toHaveCount(1);
    await expect(page.getByRole("link", { name: /Placement orientation/ })).toBeVisible();
    await expect(search).toHaveValue("Placement");
    await expect(page.getByRole("combobox", { name: "Filter by status" })).toHaveText("Approved");

    await search.fill("no such form");
    await page.getByRole("button", { name: "Clear search and filters" }).click();
    await expect(page.getByRole("link", { name: /Resume review/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Block view" })).toHaveAttribute("aria-pressed", "true");
});

test("admins can switch layouts and search beyond the first page of submissions", async ({ page }) => {
    await signInWithFixture(page, "admin", ["forms.manage", "submissions.review"]);
    await page.route("**/api/v1/admin/forms", route => route.fulfill({ json: [
        { id: 41, title: "Placement registration", publishedVersion: 2, hasDraft: true },
        { id: 42, title: "Placement orientation", publishedVersion: 0, hasDraft: true },
    ] }));
    await page.route("**/api/v1/admin/submissions*", route => {
        const params = new URL(route.request().url()).searchParams;
        const search = params.get("q");
        const submitted = { version: 1, userEmail: "user@example.invalid", status: "submitted" };
        if (!search) {
            return route.fulfill({ json: {
                items: [{ ...submitted, id: 90, formTitle: "Recent submission", userName: "Latest Student" }],
                nextBefore: 90,
            } });
        }
        if (search === "Earlier" && params.get("status") === "submitted") {
            const before = params.get("before");
            return route.fulfill({ json: {
                items: [{ ...submitted, id: before ? 12 : 20, formTitle: before ? "Workshop" : "Placement",
                    userName: "Earlier Student" }],
                nextBefore: before ? undefined : 20,
            } });
        }
        return route.fulfill({ json: { items: [] } });
    });
    await page.goto("/admin/forms");
    await chooseStatus(page, "Live");
    const statusFilter = page.getByRole("combobox", { name: "Filter by status" });
    const statusMenu = page.getByRole("listbox");
    for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await statusFilter.press("Enter");
        await expect(statusMenu).toHaveCSS("width", "192px");
        const longLabel = statusMenu.getByText("Live with draft", { exact: true });
        await expect(longLabel).toBeVisible();
        expect(await longLabel.evaluate(label => label.offsetHeight)).toBe(
            await longLabel.evaluate(label => parseFloat(getComputedStyle(label).lineHeight))
        );
        await page.keyboard.press("Escape");
        await expect(statusFilter).toBeFocused();
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("textbox", { name: "Search forms" }).fill("placement");
    await chooseStatus(page, "Draft");
    await page.getByRole("button", { name: "Block view" }).click();
    await expect(page.locator('[data-view="blocks"]').getByRole("link", { name: /Placement orientation/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Placement registration/ })).toHaveCount(0);

    await page.getByRole("link", { name: "Submissions" }).click();
    await expect(page.getByRole("link", { name: /Latest Student/ })).toBeVisible();
    await page.getByRole("textbox", { name: "Search submissions" }).fill("Earlier");
    await chooseStatus(page, "Awaiting review");
    await expect(page.getByRole("link", { name: /Placement.*Earlier Student/ })).toBeVisible();
    await page.getByRole("button", { name: "Block view" }).click();
    await page.getByRole("button", { name: "Load more results" }).click();
    await expect(page.locator('[data-view="blocks"]').getByRole("link", { name: /Workshop.*Earlier Student/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Latest Student/ })).toHaveCount(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
    test(`admin form layouts and field editing respect ${reducedMotion} motion`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion });
        const width = reducedMotion === "reduce" ? 390 : 1280;
        await page.setViewportSize({ width, height: 844 });
        await signInWithFixture(page, "admin", ["forms.manage"]);
        const title = "Summer internship application";
        const fields = Array.from({ length: 18 }, (_, i) => ({
            id: "field-" + i, type: "text", label: "Question " + (i + 1), required: false,
        }));
        await page.route("**/api/v1/admin/forms", route => route.fulfill({ json: [
            { id: 47, title, jobApplication: true, hasDraft: true, publishedVersion: 2 },
        ] }));
        await page.route("**/api/v1/admin/forms/47", route => route.fulfill({ json: {
            id: 47, jobApplication: true, revision: 3, publishedVersion: 2, draft: { title, description: "", fields },
        } }));
        await page.goto("/admin/forms");
        const expected = reducedMotion === "reduce" ? "none" : "workspace-view-enter";
        const press = (name: string) => page.getByRole("button", { name, exact: true }).press("Enter");
        await press("Block view");
        const card = page.getByRole("link", { name: /Summer internship application/ });
        await expect(card).toContainText("Live with draft");
        await expect(page.locator(".workspace-view-enter").filter({ has: card })).toHaveCSS("animation-name", expected);
        await card.press("Enter");
        await page.getByRole("button", { name: /^Question 18/ }).press("Enter");
        const settings = page.getByRole("complementary", { name: "Form settings" });
        const field = settings.getByLabel("Field label");
        await expect(settings.locator(".workspace-view-enter")).toHaveCSS("animation-name", expected);
        await field.fill("Portfolio URL");
        await press("Move field up");
        await expect(settings).toContainText("Field 17 of 18");
        await press("Preview");
        const preview = page.locator(".workspace-view-enter").filter({ hasText: "Answers aren’t saved" });
        await expect(preview).toHaveCSS("animation-name", expected);
        if (reducedMotion === "no-preference") {
            await expect(preview).toHaveCSS("animation-duration", "0.12s");
            await expect(preview).toHaveCSS("animation-timing-function", "ease-out");
        }
        await press("Back to editor");
        await expect(field).toHaveValue("Portfolio URL");
        await expect(page.getByRole("button", { name: /Portfolio URL/ })).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
}
