import { expect, test } from "@playwright/test";

for (const role of ["user", "admin"]) {
    test(role + " can explore the homepage and sign in to their workspace", async ({ page }) => {
        const admin = role === "admin";
        let signedIn = false;
        await page.route("**/api/v1/**", route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/auth/sessions")) {
                signedIn = true;
                return route.fulfill({ status: 204 });
            }
            if (!signedIn) return route.fulfill({ status: 401, json: { code: "authentication_required" } });
            if (path.endsWith("/users/me")) return route.fulfill({ json: {
                id: 7, firstName: "Test", lastName: "User", email: "user@example.invalid", role,
                permissions: admin ? ["jobs.applicants.view"] : [], verified: true,
            } });
            if (path.endsWith("/application-updates")) return route.fulfill({ json: {
                items: [{ id: 51, title: "Analyst", company: "Example" }],
            } });
            return route.fulfill({ json: {} });
        });
        await page.goto("/");
        const main = page.getByRole("main");
        await expect(main.getByRole("article", { name: "Example opening" })).toContainText("Apply by");
        await expect(main.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register?from=%2F");
        if (admin) {
            await main.getByRole("button", { name: "Coordinators" }).press("Enter");
            await page.reload();
            await expect(main.getByRole("figure")).toContainText("40% of recipients applied");
        }
        await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toHaveAttribute("href",
            admin ? "/admin/login?from=%2F" : "/login?from=%2F");
        await expect(main.getByText("Example data")).toBeVisible();
        for (const width of [1366, 768, 390, 320]) {
            await page.setViewportSize({ width, height: 900 });
            expect(await main.evaluate(el => el.scrollWidth)).toBe(width);
        }
        await main.getByRole("link", { name: admin ? "Coordinator sign-in" : "Student sign-in" }).click();
        await page.getByLabel("Email", { exact: true }).fill("user@example.invalid");
        await page.getByLabel("Password", { exact: true }).fill("example fixture password");
        await page.getByRole("button", { name: "Sign In with Email" }).click();
        await expect(page).toHaveURL("/");
        await expect(main.getByRole("link", { name: admin ? /Manage posts/ : /Browse jobs/ })).toHaveAttribute("href", admin ? "/admin/jobs" : "/jobs");
        if (!admin) await expect(main.getByRole("link", { name: "Update application for Analyst" })).toHaveAttribute("href", "/jobs/51/application");
        await expect(main.getByText("My Applications")).toHaveCount(admin ? 0 : 1);
        await expect(main.getByText("Audiences")).toHaveCount(0);
        await expect(main.getByText("Example data")).toHaveCount(0);
    });
}

test("returning to the student preview respects reduced motion and clears the coordinator link", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.route("**/api/v1/**", route => route.fulfill({ status: 401 }));
    await page.goto("/?view=coordinator");
    await expect(page.getByRole("button", { name: "Coordinators" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Students" }).press("Enter");
    await expect(page).toHaveURL("/");
    await expect(page.locator(".home-preview")).toHaveCSS("animation-name", "none");
    await expect(page.getByRole("article", { name: "Example opening" })).toBeVisible();
    await expect(page.getByRole("figure")).toHaveCount(0);
});
