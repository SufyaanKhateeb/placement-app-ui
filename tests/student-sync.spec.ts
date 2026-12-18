import { expect, test, type Page } from "@playwright/test";

const syncPath = "/admin/student-sync";

async function mockSession(page: Page, role: "admin" | "user", permissions: string[]) {
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: {
                id: 1, firstName: "Test", lastName: "Admin", email: "test@example.invalid", verified: true, role, permissions,
            } });
        } else {
            await route.fulfill({ status: 404, json: {} });
        }
    });
}

test("Super Admin can run a source and review its counts and record rejections", async ({ page }) => {
    await mockSession(page, "admin", ["students.sync"]);
    let requests = 0;
    let finish!: () => void;
    const release = new Promise<void>(resolve => { finish = resolve; });
    let latest = null;
    await page.route("**/api/v1" + syncPath, route => route.fulfill({
        json: [{ id: "registrar", intervalMinutes: 60, running: false, latest }],
    }));
    await page.route("**/api/v1" + syncPath + "/registrar", async route => {
        expect(route.request().method()).toBe("POST");
        requests++;
        await release;
        latest = {
            trigger: "manual", status: "partial", startedAt: "2026-12-03T10:00:00Z", finishedAt: "2026-12-03T10:00:10Z",
            updated: 2, unchanged: 1, rejected: 2,
            issues: [{ row: 4, code: "unmatched_account" }, { row: 5, code: "ambiguous_account" }],
        };
        await route.fulfill({ json: latest });
    });

    await page.goto("/");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Student data sync" }).press("Enter");
    await expect(page.getByRole("heading", { name: "Student data sync" })).toBeVisible();
    const source = page.getByRole("region", { name: "registrar" });
    await expect(source.getByText("Scheduled every 60 min")).toBeVisible();
    await expect(source.getByText("No runs yet.")).toBeVisible();
    await source.getByRole("button", { name: "Sync now" }).press("Enter");
    const syncing = source.getByRole("button", { name: "Syncing…" });
    await expect(syncing).toBeDisabled();
    await expect(syncing).toHaveAttribute("aria-busy", "true");
    await expect(syncing.locator('svg[data-icon="inline-start"]')).toHaveCount(1);
    await expect(syncing.locator("svg")).toHaveCSS("animation-name", "spin");
    await expect(source.getByRole("status")).toHaveText("Sync in progress.");
    finish();
    await expect(source.getByText("Completed with rejections")).toBeVisible();
    await expect(source.getByRole("definition")).toHaveText(["2", "1", "2"]);
    await source.getByText("Rejected records").press("Enter");
    await expect(source.getByText("Row 4 — No account with a verified matching email")).toBeVisible();
    await expect(source.getByText("Row 5 — More than one student or account matches")).toBeVisible();
    expect(requests).toBe(1);
});

test("Super Admin sees stored connector failures and concurrent-run feedback", async ({ page }) => {
    await mockSession(page, "admin", ["students.sync"]);
    await page.route("**/api/v1" + syncPath, route => route.fulfill({
        json: [{
            id: "registrar", intervalMinutes: 0, running: false,
            latest: {
                trigger: "manual", status: "failed", startedAt: "2026-12-03T10:00:00Z", finishedAt: "2026-12-03T10:00:10Z",
                updated: 0, unchanged: 0, rejected: 0, failure: "connector_unavailable", issues: [],
            },
        }],
    }));
    await page.route("**/api/v1" + syncPath + "/registrar", route => route.fulfill({ status: 409, json: {} }));
    await page.goto(syncPath);
    await expect(page.getByText("Could not read from the connector.")).toBeVisible();
    await page.getByRole("button", { name: "Sync now" }).click();
    await expect(page.getByText("A sync was already running for this source.")).toBeVisible();
});

for (const role of ["admin", "user"] as const) {
    test(`${role} without the required access cannot open student data sync`, async ({ page }) => {
        await mockSession(page, role, role === "admin" ? ["roles.manage"] : ["students.sync"]);
        let requests = 0;
        await page.route("**/api/v1" + syncPath + "**", async route => {
            requests++;
            await route.fulfill({ status: 403, json: {} });
        });
        await page.goto(syncPath);
        await expect(page.getByRole("heading", { name: "Access required" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Student data sync" })).toHaveCount(0);
        expect(requests).toBe(0);
    });
}
