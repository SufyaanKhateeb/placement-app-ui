import { expect, test } from "@playwright/test";

test("the public desktop header aligns with the homepage and groups its controls", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.route("**/api/v1/**", route => route.fulfill({ status: 401, json: { code: "authentication_required" } }));
    await page.goto("/");

    const header = page.getByRole("banner");
    const brand = header.getByRole("link", { name: "Placement App" });
    const signIn = header.getByRole("link", { name: "Sign in", exact: true });
    const theme = header.getByRole("button", { name: "Toggle theme" });
    const hero = page.locator(".welcome-hero");
    await expect(signIn).toBeVisible();
    await expect(header.getByRole("link")).toHaveCount(2);

    const [brandBounds, signInBounds, themeBounds, heroBounds] = await Promise.all(
        [brand, signIn, theme, hero].map(element => element.boundingBox())
    );
    expect(brandBounds!.x).toBeCloseTo(heroBounds!.x, 0);
    expect(themeBounds!.x + themeBounds!.width).toBeCloseTo(heroBounds!.x + heroBounds!.width, 0);
    expect(themeBounds!.x - signInBounds!.x - signInBounds!.width).toBeLessThanOrEqual(8);
    await signIn.click();
    await expect(page.getByRole("navigation", { name: "Sign-in type" }).getByRole("link", { name: "Admin" })).toBeVisible();
});

test("mobile navigation opens by keyboard and restores focus on Escape", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/v1/**", route => route.fulfill({ status: 401, json: { code: "authentication_required" } }));
    await page.goto("/");
    const trigger = page.getByRole("button", { name: "Open navigation" });
    await trigger.focus();
    await trigger.press("Enter");
    const navigation = page.getByRole("dialog", { name: "Navigation" });
    await expect(navigation).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(navigation).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await navigation.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/login?from=%2F");
    await expect(navigation).toBeHidden();
});

test("form builder edits and saves values through the migrated controls", async ({ page }) => {
    const draft = { title: "Workshop", description: "", fields: [] };
    const form = { id: 41, revision: 1, draft, publishedVersion: 0, published: null };
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin",
                email: "fixture@example.invalid", role: "admin", permissions: ["forms.manage"], verified: false } });
        } else if (path.endsWith("/admin/forms/41")) {
            await route.fulfill({ json: form });
        } else if (path.endsWith("/admin/forms/41/draft")) {
            const body = route.request().postDataJSON();
            expect(body).toMatchObject({ revision: 1, draft: { fields: [{ label: "Seats", type: "integer", required: true }] } });
            await route.fulfill({ json: { revision: 2, draft: body.draft } });
        } else {
            await route.fulfill({ json: [] });
        }
    });

    await page.goto("/admin/forms/41");
    const add = page.getByRole("button", { name: "Add field" });
    await add.press("Enter");
    const fieldMenu = page.getByRole("menu");
    await expect(fieldMenu).toHaveCSS("width", "192px");
    await fieldMenu.getByRole("menuitem", { name: "Text", exact: true }).click();
    await page.getByLabel("Field label").fill("Seats");
    const fieldType = page.getByRole("combobox", { name: "Field type" });
    await fieldType.click();
    await page.getByRole("option", { name: "Whole number" }).click();
    await expect(fieldType).toContainText("Whole number");
    await page.getByRole("checkbox", { name: "Required answer" }).check();
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByText("Draft saved.", { exact: true })).toBeVisible();
});

test("a submitted answer retains its server validation message", async ({ page }) => {
    const form = { id: 41, version: 1, definition: { title: "Workshop", description: "",
        fields: [
            { id: "seats", label: "Seats", type: "integer", required: true },
            { id: "attending", label: "Attending", type: "boolean", required: true },
        ] } };
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { id: 8, firstName: "Test", lastName: "Member", email: "member@example.invalid",
                role: "user", permissions: ["forms.browse", "submissions.own"], verified: false } });
        } else if (path.endsWith("/forms/41")) {
            await route.fulfill({ json: form });
        } else if (path.endsWith("/submissions/mine")) {
            await route.fulfill({ body: "null", contentType: "application/json" });
        } else if (path.endsWith("/submissions")) {
            await route.fulfill({ status: 422, json: {
                code: "invalid_answers", error: "Correct the highlighted answers.",
                errors: { seats: "Enter at least two seats." },
            } });
        } else {
            await route.fulfill({ json: [] });
        }
    });

    await page.goto("/forms/41");
    const attending = page.getByRole("combobox", { name: "Attending (required)" });
    const answers = page.getByRole("listbox");
    for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await attending.press("Enter");
        await expect(answers).toBeVisible();
        await expect.poll(async () => {
            const field = await attending.boundingBox();
            const popup = await answers.boundingBox();
            if (!field || !popup) return false;
            return Math.abs(field.width - popup.width) <= 1 && Math.abs(field.x - popup.x) <= 1;
        }).toBe(true);
        await answers.getByRole("option", { name: "Yes", exact: true }).click();
        await expect(attending).toHaveText("Yes");
    }

    const seats = page.getByLabel("Seats (required)");
    await seats.fill("1");
    await page.getByRole("button", { name: "Submit for approval" }).click();
    await expect(seats).toHaveAttribute("aria-invalid", "true");
    await expect(seats).toHaveAccessibleDescription("Enter at least two seats.");
});

test("a reviewer can insert a field mention by keyboard", async ({ page }) => {
    const review = { id: 53, version: 1, revision: 1, status: "submitted", userName: "Test Member",
        userEmail: "member@example.invalid", values: { seats: 1 }, definition: { title: "Workshop", description: "",
        fields: [{ id: "seats", label: "Seats", type: "integer", required: true }] } };
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Reviewer", email: "reviewer@example.invalid",
                role: "admin", permissions: ["submissions.review"], verified: false } });
        } else if (route.request().method() === "PATCH") {
            const body = route.request().postDataJSON();
            expect(body).toMatchObject({ revision: 1, decision: "changes_requested",
                comment: [{ text: "Please check " }, { fieldId: "seats" }] });
            await route.fulfill({ json: { ...review, revision: 2, status: "changes_requested", comment: body.comment } });
        } else if (path.endsWith("/admin/submissions/53")) {
            await route.fulfill({ json: review });
        } else {
            await route.fulfill({ json: [] });
        }
    });

    await page.goto("/admin/submissions/53");
    const editor = page.getByLabel("Review comment");
    await editor.fill("Please check @");
    await expect(page.getByRole("group", { name: "Field mentions" })).toBeVisible();
    await editor.press("Enter");
    await expect(editor).toHaveValue("Please check @seats ");
    await page.getByRole("button", { name: "Request changes" }).click();
    await expect(page.getByRole("heading", { name: "Review feedback" })).toBeVisible();
});

test("account and theme dropdowns stay in the viewport and support keyboard actions", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    let signedIn = true;
    await page.route("**/api/v1/**", route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (request.method() === "DELETE" && path.endsWith("/auth/sessions/current")) {
            signedIn = false;
            return route.fulfill({ status: 204 });
        }
        if (!signedIn) return route.fulfill({ status: 401, json: { code: "authentication_required" } });
        if (path.endsWith("/users/me")) return route.fulfill({ json: {
            id: 7, firstName: "Test", lastName: "User", email: "fixture@example.invalid",
            role: "user", permissions: ["forms.browse"], verified: true,
        } });
        return route.fulfill({ json: [] });
    });

    await page.goto("/account");
    const theme = page.getByRole("button", { name: "Toggle theme" });
    const menu = page.getByRole("menu");
    await theme.press("Enter");
    await expect(menu).toHaveCSS("width", "128px");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(theme).toBeFocused();
    await theme.press("Enter");
    await menu.getByRole("menuitem", { name: "Dark", exact: true }).press("Enter");
    await expect(page.locator("html")).toHaveClass(/\bdark\b/);
    await expect(menu).toBeHidden();

    const account = page.getByRole("button", { name: "Account menu" });
    await account.press("Enter");
    await expect(menu).toHaveCSS("width", "256px");
    const bounds = await menu.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(390);
    await menu.getByRole("menuitem", { name: "Forms", exact: true }).press("Enter");
    await expect(page).toHaveURL(/\/forms$/);
    await expect(menu).toBeHidden();

    await account.press("Enter");
    await menu.getByRole("menuitem", { name: "Sign out" }).press("Enter");
    await expect(page).toHaveURL(/\/$/);
    await expect(account).toHaveCount(0);
});

test("sidebar keeps theme choices inside the account menu in both widths", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
    const name = "Sam Alexander-Narayanan";
    await page.route("**/api/v1/**", route => route.fulfill({ json: route.request().url().endsWith("/users/me")
        ? { id: 17, firstName: "Sam", lastName: "Alexander-Narayanan", email: "sam@example.invalid",
            role: "admin", permissions: ["forms.manage"], verified: true }
        : { count: 0 } }));
    await page.goto("/");
    const account = page.getByRole("button", { name: "Account menu" });
    const theme = page.getByRole("button", { name: "Toggle theme" });
    const menu = page.getByRole("menu");
    await expect(account).toContainText(name);
    await expect(theme).toHaveCount(0);
    const center = async (locator: typeof account) => {
        const box = (await locator.boundingBox())!;
        return box.x + box.width / 2;
    };
    const home = page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Home" }).locator("svg");
    const avatar = account.getByText("SA", { exact: true });
    const checkInset = async () => {
        const button = (await account.boundingBox())!;
        const icon = (await avatar.boundingBox())!;
        expect(icon.x - button.x).toBe(6);
        expect(icon.y - button.y).toBe(6);
        expect(button.y + button.height - icon.y - icon.height).toBe(6);
        expect(await center(avatar)).toBe(await center(home));
    };
    await checkInset();
    await account.press("Enter");
    await expect(menu.getByText(name)).toBeVisible();
    await expect(menu.getByText("sam@example.invalid")).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "Manage forms" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
    await account.press("Enter");
    await expect(menu.getByRole("menuitem", { name: "System" })).toHaveAttribute("aria-current", "true");
    await menu.getByRole("menuitem", { name: "Dark" }).press("Enter");
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(menu).toBeHidden();
    await page.getByRole("button", { name: "Collapse sidebar" }).press("Enter");
    await expect(page.locator(".workspace-rail")).toHaveCSS("width", "60px");
    await checkInset();
    await expect(theme).toHaveCount(0);
    await account.press("Enter");
    await expect(menu).toBeInViewport();
    await expect(menu.getByRole("menuitem", { name: "Dark" })).toHaveAttribute("aria-current", "true");
    await page.keyboard.press("Escape");
    await expect(account).toBeFocused();
});
