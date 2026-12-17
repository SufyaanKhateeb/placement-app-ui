import { expect, test } from "@playwright/test";

test("public home explains participation and separates student and coordinator entry", async ({ page }) => {
    await page.route("**/api/v1/**", route => route.fulfill({ status: 401 }));
    await page.goto("/");
    const main = page.getByRole("main");
    await expect(main.getByRole("link", { name: "Student sign-in" })).toHaveAttribute("href", "/login");
    await expect(main.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", "/register");
    await expect(main.getByRole("figure")).toContainText("Example data");
    await expect(main.getByRole("figure")).toContainText("40% of recipients applied");
    for (const width of [1366, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await main.evaluate(el => el.scrollWidth)).toBe(width);
    }
    await main.getByRole("link", { name: "Coordinator sign-in" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
});

for (const role of ["user", "admin"]) {
    test(role + " home shows permitted work without sample statistics", async ({ page }) => {
        await page.route("**/api/v1/**", route => route.fulfill({ json: route.request().url().endsWith("/users/me")
            ? { id: 7, firstName: "Test", lastName: "User", email: "user@example.invalid", role, permissions: role === "admin" ? ["jobs.applicants.view"] : [], verified: true }
            : {} }));
        await page.goto("/");
        const main = page.getByRole("main");
        const admin = role === "admin";
        await expect(main.getByRole("link", { name: admin ? /Manage jobs/ : /Browse jobs/ })).toHaveAttribute("href", admin ? "/admin/jobs" : "/jobs");
        await expect(main.getByText("My Applications")).toHaveCount(admin ? 0 : 1);
        await expect(main.getByText("Audiences")).toHaveCount(0);
        await expect(main.getByText("Example data")).toHaveCount(0);
    });
}
