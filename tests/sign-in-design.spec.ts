import { expect, test } from "@playwright/test";

test("sign-in labels errors, reveals a password, and keeps user and admin credentials separate", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/v1/**", route => route.request().url().endsWith("/providers")
        ? route.fulfill({ json: { google: true } })
        : route.fulfill({ status: 401, json: { code: "authentication_required" } }));

    await page.goto("/login?from=%2Fforms");
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", "/api/v1/auth/google");
    await page.getByRole("button", { name: "Sign In with Email" }).click();
    await expect(page.getByLabel("Email", { exact: true })).toHaveAccessibleDescription("Invalid email address");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("example fixture password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");

    await page.getByRole("navigation", { name: "Sign-in type" }).getByRole("link", { name: "Admin" }).click();
    await expect(page.getByRole("heading", { name: "Admin sign-in" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute("href", "/api/v1/auth/google/admin");
    await expect(password).toHaveValue("");
    await expect(password).toHaveAttribute("type", "password");
});

test("Google connection shows a retryable loading failure and a confirmed connected account", async ({ page }) => {
    let tries = 0;
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/users/me")) return route.fulfill({ json: {
            id: 7, firstName: "Test", lastName: "User", email: "student@example.invalid", role: "user",
            permissions: ["forms.browse"], verified: true,
        } });
        if (path.endsWith("/providers")) return route.fulfill({ json: { google: true } });
        if (path.endsWith("/google/link")) {
            tries++;
            return tries === 1
                ? route.fulfill({ status: 500, json: {} })
                : route.fulfill({ json: { linked: true } });
        }
        return route.fulfill({ json: {} });
    });
    await page.goto("/account");
    const connection = page.getByRole("region", { name: "Google sign-in" });
    await expect(connection.getByRole("alert")).toContainText("Could not check your Google connection.");
    await connection.getByRole("button", { name: "Try again" }).click();
    await expect(connection.getByText("Connected", { exact: true })).toBeVisible();
    await expect(connection.getByText("student@example.invalid", { exact: true })).toBeVisible();
});

test("admin sign-in redirects an active admin session and remains available from a user session", async ({ page }) => {
    let role: "user" | "admin" = "user";
    await page.route("**/api/v1/**", route => {
        const request = route.request();
        const path = new URL(request.url()).pathname;
        if (path.endsWith("/auth/sessions") && request.method() === "POST") {
            expect(request.postDataJSON()).toMatchObject({ mode: "admin" });
            role = "admin";
            return route.fulfill({ status: 204 });
        }
        if (path.endsWith("/users/me")) {
            return route.fulfill({ json: {
                id: 7, firstName: "Test", lastName: "User", email: "test@example.invalid",
                accountType: "user", role, permissions: [], verified: true,
            } });
        }
        return route.fulfill({ json: {} });
    });

    await page.goto("/admin/login");
    await expect(page.getByRole("heading", { name: "Admin sign-in" })).toBeVisible();
    await page.getByLabel("Email", { exact: true }).fill("test@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("example fixture password");
    await page.getByRole("button", { name: "Sign In with Email" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Admin account" })).toBeVisible();

    await page.goto("/admin/login");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Admin sign-in" })).toHaveCount(0);
});

test("session loading is centered before and after sign-in", async ({ page }) => {
    let signedIn = false;
    let releaseInitialSession = () => {};
    let releaseProfile = () => {};
    const initialSession = new Promise<void>(resolve => { releaseInitialSession = resolve; });
    const profile = new Promise<void>(resolve => { releaseProfile = resolve; });

    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/auth/sessions")) {
            signedIn = true;
            return route.fulfill({ status: 204 });
        }
        if (path.endsWith("/renewals")) {
            if (!signedIn) {
                await initialSession;
                return route.fulfill({ status: 401, json: { code: "authentication_required" } });
            }
            await profile;
            return route.fulfill({ status: 204 });
        }
        if (path.endsWith("/users/me")) return route.fulfill({ json: {
            id: 7, firstName: "Test", lastName: "User", email: "test@example.invalid",
            role: "user", permissions: ["forms.browse"], verified: true,
        } });
        if (path.endsWith("/forms")) return route.fulfill({ json: [] });
        return route.fulfill({ json: { google: false } });
    });

    async function expectCentered() {
        const main = page.getByRole("main");
        const spinner = main.getByRole("status", { name: "Loading" });
        await expect(spinner).toBeVisible();
        await expect.poll(async () => {
            const [area, icon] = await Promise.all([main.boundingBox(), spinner.boundingBox()]);
            if (!area || !icon) return false;
            return Math.abs(area.x + area.width / 2 - icon.x - icon.width / 2) <= 1 &&
                Math.abs(area.y + area.height / 2 - icon.y - icon.height / 2) <= 1;
        }).toBe(true);
    }

    await page.goto("/login");
    await expectCentered();
    releaseInitialSession();
    await page.getByLabel("Email", { exact: true }).fill("test@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("example fixture password");
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Sign In with Email" }).click();
    await expect(page).toHaveURL(/\/forms$/);
    await expectCentered();
    releaseProfile();
    await expect(page.getByRole("heading", { name: "Forms" })).toBeVisible();
});
