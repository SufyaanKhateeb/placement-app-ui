import { expect, test } from "@playwright/test";

const openings = [
    ["Software engineering intern", "Northstar Labs", 128],
    ["Product analyst", "Orbit Works", 82],
    ["Graduate engineer", "Meridian Systems", 156],
    ["Design intern", "Field Studio", 45],
] as const;

for (const admin of [false, true]) {
    const role = admin ? "admin" : "user";
    test(role + " dashboard uses scoped records and provides keyboard page navigation", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const requested = new Set<string>();
        const jobs = openings.map(([title, company, recipientCount], i) => ({
            id: i + 1, kind: "job", title, company, recipientCount, publishedAt: "2026-12-09T11:00:00Z",
            acceptsApplications: true, location: "Bengaluru", deadline: "2099-01-" + (19 - i) + "T10:00:00Z",
        }));
        await page.route("**/api/v1/**", route => {
            const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
            requested.add(path);
            if (path === "/users/me") return route.fulfill({ json: { id: 7, firstName: "Sam", lastName: "Thomas",
                email: "test@example.invalid", role, permissions: admin
                    ? ["jobs.applicants.view", "jobs.publish", "forms.manage", "submissions.review"] : ["forms.browse"], verified: true } });
            if (path === "/admin/jobs") return route.fulfill({ json: { items: [...jobs, { ...jobs[0], id: 9, title: "Draft", publishedAt: null }], nextBefore: 8 } });
            if (path === "/jobs") return route.fulfill({ json: { items: [...jobs, { ...jobs[0], id: 9, title: "Closed", acceptsApplications: false }] } });
            if (path === "/my-applications") return route.fulfill({ json: { items: [
                { id: 8, title: "Data analyst", company: "Prairie", appliedAt: "2026-12-13T10:00:00Z" },
                { id: 9, title: "Platform engineer", company: "Tandem Labs", appliedAt: "2026-12-10T10:00:00Z" },
            ] } });
            return route.fulfill({ json: { items: [], count: 0 } });
        });
        await page.goto("/");
        const main = page.getByRole("main");
        if (admin) {
            await expect(main.getByText("411+", { exact: true })).toBeVisible();
            await expect(main.getByRole("link", { name: "View applicants for Product analyst" })).toHaveAttribute("href", "/admin/jobs/2/applicants");
            await expect(main.getByText("Draft", { exact: true })).toHaveCount(0);
            expect(requested.has("/jobs")).toBe(false);
            await expect(main.locator(".delivery-fill").first()).toHaveCSS("animation-name", "delivery-appear");
        } else {
            await expect(main.getByRole("link", { name: /Data analyst/ })).toHaveAttribute("href", "/my-applications/8");
            await expect(main.getByText("Closed")).toHaveCount(0);
            await expect(main.getByRole("list").first().getByRole("link").first()).toContainText("Design intern");
            expect(requested.has("/admin/jobs")).toBe(false);
        }
        for (const width of [1366, 390, 320, 800]) {
            await page.setViewportSize({ width, height: 900 });
            expect(await main.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
        }
        await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
        await page.reload();
        await expect(page.locator("html")).toHaveClass(/dark/);
        await expect(main.locator(".dashboard-metrics")).toHaveCSS("animation-name", "none");
        await page.keyboard.press("Control+k");
        await expect(page.getByRole("dialog", { name: "Go to page" })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("button", { name: "Go to page" })).toHaveCount(0);
        await page.keyboard.press("Meta+k");
        const dialog = page.getByRole("dialog", { name: "Go to page" });
        await expect(dialog).toHaveCSS("animation-name", "none");
        await expect(dialog.getByText("Manage posts")).toHaveCount(admin ? 1 : 0);
        await dialog.getByRole("textbox").fill("notifications");
        await page.keyboard.press("Enter");
        await expect(dialog).toBeHidden();
        await expect(page).toHaveURL(/\/notifications$/);
    });
}

test("a coordinator without job access never requests job data", async ({ page }) => {
    const requests: string[] = [];
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        requests.push(path);
        return route.fulfill({ json: path.endsWith("/users/me")
            ? { id: 18, role: "admin", firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                permissions: ["forms.manage"], verified: true } : { count: 0 } });
    });
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: "Manage forms" })).toBeVisible();
    await expect(main.getByText("Delivery by post")).toHaveCount(0);
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Go to page" });
    await expect(dialog.getByText("Manage forms")).toBeVisible();
    await expect(dialog.getByText("Manage posts")).toHaveCount(0);
    expect(requests.filter(path => path.includes("/jobs"))).toEqual([]);
});

test("an unavailable overview offers a retry and keeps publisher and reviewer actions separate", async ({ page }) => {
    let failed = true;
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/users/me")) return route.fulfill({ json: { id: 19, role: "admin",
            firstName: "Test", lastName: "Admin", email: "admin@example.invalid", permissions: ["jobs.publish"], verified: true } });
        if (path.endsWith("/admin/jobs")) return route.fulfill(failed ? { status: 503, json: {} } : { json: { items: [
            { id: 11, kind: "job", title: "Trainee", publishedAt: "2026-12-07T12:00:00Z", company: "Example", recipientCount: 32 },
        ] } });
        return route.fulfill({ json: { count: 0 } });
    });
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("alert")).toContainText("Couldn’t load");
    await expect(main.getByText("Deliveries")).toHaveCount(0);
    failed = false;
    await main.getByRole("button", { name: "Retry" }).click();
    await expect(main.getByText("32 students")).toBeVisible();
    await expect(main.getByRole("link", { name: "Trainee" })).toHaveAttribute("href", "/admin/jobs/11");
    await expect(main.getByRole("link", { name: /View applicants/ })).toHaveCount(0);
});

test("signed-in navigation uses the favicon and primary actions maintain contrast", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" });
    await page.route("**/api/v1/**", route => route.fulfill({ json: route.request().url().endsWith("/users/me")
        ? { id: 35, firstName: "Sam", lastName: "Test", email: "test@example.invalid", role: "user", permissions: [], verified: true }
        : { items: [], count: 0 } }));
    await page.goto("/");
    const brand = page.getByRole("link", { name: "Placement App" });
    const logo = brand.locator("img");
    const favicon = await page.locator('link[rel="icon"]').evaluate(el => new URL((el as HTMLLinkElement).href).pathname);
    await expect(logo).toHaveAttribute("src", favicon);
    await expect(logo).toHaveCSS("width", "22px");
    await expect(logo).toHaveCSS("height", "22px");
    await page.evaluate(() => document.fonts.ready);
    const label = brand.getByText("Placement App");
    expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(brand).toHaveCSS("column-gap", "8px");
    const button = page.getByRole("main").getByRole("link", { name: "Browse jobs" });
    for (const hover of [false, true]) {
        if (hover) await button.hover();
        const contrast = await button.evaluate(el => {
            const ctx = document.createElement("canvas").getContext("2d")!;
            const style = getComputedStyle(el);
            // Composite translucent hover colors over white for the lightest surface.
            const luminance = (color: string) => {
                ctx.fillStyle = "white";
                ctx.fillRect(0, 0, 1, 1);
                ctx.fillStyle = color;
                ctx.fillRect(0, 0, 1, 1);
                const [r, g, b] = [...ctx.getImageData(0, 0, 1, 1).data].map(c => c / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
                return r * 0.2126 + g * 0.7152 + b * 0.0722;
            };
            return (luminance(style.color) + 0.05) / (luminance(style.backgroundColor) + 0.05);
        });
        expect(contrast).toBeGreaterThanOrEqual(4.5);
    }
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    const box = (await logo.boundingBox())!;
    expect(box.x + box.width / 2).toBe(30);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(logo).toHaveAttribute("src", favicon);
    await expect(logo).toHaveCSS("width", "22px");
});

for (const role of ["admin", "user"]) {
    test(role + " page edges follow the workspace breadcrumb and mobile header", async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.route("**/api/v1/**", route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/users/me")) return route.fulfill({ json: {
                id: 27, firstName: "Test", lastName: "Student", email: "student@example.invalid",
                role, permissions: role === "admin" ? ["forms.manage", "submissions.review", "jobs.publish", "jobs.applicants.view", "students.sync"] : ["forms.browse"], verified: true,
            } });
            if (path.endsWith("/admin/submissions/1")) return route.fulfill({ json: {
                id: 1, revision: 1, version: 1, status: "submitted", definition: { title: "Profile", fields: [] },
                values: {}, userEmail: "student@example.invalid", submittedAt: "2026-12-01T00:00:00Z",
            } });
            if (path.endsWith("/admin/student-sync")) return route.fulfill({ json: [] });
            if (path.endsWith("/forms")) return route.fulfill({ json: [] });
            if (path.endsWith("/forms/1")) return route.fulfill({ json: { id: 1, version: 1, definition: { title: "Profile", fields: [] } } });
            return route.fulfill({ json: { items: [], count: 0 } });
        });
        const paths = role === "admin"
            ? ["/admin", "/admin/forms", "/admin/submissions", "/admin/submissions/1", "/admin/jobs", "/admin/jobs/1/applicants", "/admin/student-sync"]
            : ["/", "/jobs", "/my-applications", "/notifications", "/forms", "/account", "/forms/1"];
        for (const path of paths) {
            await page.setViewportSize({ width: 1600, height: 900 });
            await page.goto(path);
            const trail = page.getByRole("navigation", { name: "Breadcrumb" });
            if (path === "/admin/jobs/1/applicants") {
                await expect(trail.getByRole("link", { name: "Post #1" })).toHaveAttribute("href", "/admin/jobs/1");
            }
            if (path === "/admin/submissions/1" || path === "/forms/1") {
                await expect(trail.getByRole("link")).toHaveAttribute("href", path.slice(0, -2));
                await expect(trail.locator('[aria-current="page"]')).toHaveText(role === "admin" ? "Submission #1" : "Form");
            }
            const content = page.locator(".workspace-page, .workspace-directory, .account-page, .answer-page, .submission-heading").first();
            await expect(content).toBeVisible();
            for (const width of [1600, 1024, 680, 390]) {
                await page.setViewportSize({ width, height: 860 });
                if (width === 1024) await page.getByRole("button", { name: "Collapse sidebar" }).click();
                const reference = page.locator(width >= 768 ? ".workspace-bar" : ".workspace-topbar > div");
                const edges = (locator: typeof content) => locator.evaluate(element => {
                    const rect = element.getBoundingClientRect();
                    const style = getComputedStyle(element);
                    return [rect.left + element.clientLeft + parseFloat(style.paddingLeft),
                        rect.left + element.clientLeft + element.clientWidth - parseFloat(style.paddingRight)];
                });
                expect(await edges(content), path + " at " + width).toEqual(await edges(reference));
            }
        }
    });
}
