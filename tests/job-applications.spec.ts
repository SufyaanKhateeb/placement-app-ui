import { expect, test } from "@playwright/test";
import type { AdminJob, Applicant, DeliveredJob } from "../src/routes/jobs/api";

const appliedAt = "2026-12-01T12:00:00Z";
const job: DeliveredJob = {
    id: 31, kind: "job", location: "", company: "Northstar", title: "Software intern",
    description: "Join the product team.", requirements: "", contact: "", applicationInstructions: "",
    publishedAt: "2026-11-30T12:00:00Z", acceptsApplications: true,
};
const account = { id: 8, firstName: "Test", lastName: "User", email: "test@example.invalid", verified: true };

test("a student records an application and sees the receipt after reloading", async ({ page }) => {
    let recordedAt: string | undefined;
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
        } else if (path === "/api/v1/jobs") {
            await route.fulfill({ json: { items: [
                { ...job, appliedAt: recordedAt },
                { ...job, id: 32, title: "Closed opportunity", acceptsApplications: false },
                { ...job, id: 33, kind: "post", description: "Campus briefing.", acceptsApplications: false },
            ] } });
        } else if (path === "/api/v1/jobs/31/application") {
            expect(route.request().method()).toBe("PUT");
            recordedAt = appliedAt;
            await route.fulfill({ json: { appliedAt } });
        } else {
            throw new Error("Unexpected request " + path);
        }
    });

    await page.goto("/jobs");
    await expect(page.getByText("Applications closed.")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Apply", exact: true })).toHaveCount(1);
    const card = page.getByRole("article").filter({ hasText: job.title });
    await card.getByRole("button", { name: "Apply" }).press("Enter");
    await expect(card.getByRole("status")).toContainText("Application recorded on");
    await expect(card.getByRole("status").locator("time")).toHaveAttribute("datetime", appliedAt);
    await page.reload();
    await expect(card.getByRole("status")).toContainText("Application recorded on");
    await expect(card.getByRole("button", { name: "Apply" })).toHaveCount(0);
});

test("an applicant viewer can open a job and reach the last applicant page", async ({ page }) => {
    const published: AdminJob = { ...job, revision: 1, applicationRevision: 1, recipientCount: 2 };
    const applicant: Applicant = { id: 23, userId: 8, firstName: "Asha", lastName: "Rao", email: "asha@example.invalid", appliedAt, formSelfReported: true };
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("**/api/v1/**", async route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith("/renewals") || url.pathname.endsWith("/users/me")) {
            await route.fulfill({ json: { ...account, role: "admin", permissions: ["jobs.applicants.view"] } });
        } else if (url.pathname === "/api/v1/admin/jobs") {
            await route.fulfill({ json: { items: [published] } });
        } else if (url.pathname === "/api/v1/admin/jobs/31/applicants") {
            const before = url.searchParams.get("before");
            if (before !== null) expect(before).toBe("23");
            await route.fulfill({ json: { title: job.title, company: job.company, ...(
                before === null ? { items: [applicant], nextBefore: 23 }
                    : { items: [{ ...applicant, id: 22, userId: 9, firstName: "Dev", email: "dev@example.invalid", formSelfReported: false }] }
            ) } });
        } else {
            throw new Error("Unexpected request " + url.pathname);
        }
    });

    await page.goto("/admin/jobs");
    await expect(page.getByRole("button", { name: "New post" })).toHaveCount(0);
    await page.getByRole("link", { name: "View applicants for Software intern" }).click();
    await expect(page.getByRole("heading", { name: "Applicants", exact: true })).toBeVisible();
    await expect(page.getByText("asha@example.invalid")).toBeVisible();
    await expect(page.getByText("Google Forms submission · self-reported")).toHaveCount(1);
    await page.getByRole("button", { name: "Load more applicants" }).click();
    await expect(page.getByRole("list", { name: "Job applicants" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("dev@example.invalid")).toBeVisible();
    await expect(page.getByText("Google Forms submission · self-reported")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Load more applicants" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

for (const width of [1440, 390]) {
    test(`a student opens and confirms an external form at ${width}px`, async ({ page, context }) => {
        const formUrl = "https://forms.gle/Responder_123";
        let confirmations = 0;
        await page.setViewportSize({ width, height: 844 });
        await context.route(formUrl, route => route.fulfill({ body: "<h1>Company form</h1>", contentType: "text/html" }));
        await page.route("**/api/v1/**", async route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
                await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
            } else if (path === "/api/v1/jobs") {
                await route.fulfill({ json: { items: [
                    { ...job, applicationFormUrl: formUrl, applicationInstructions: "Prepare your CV.",
                        ...(confirmations ? { appliedAt, formSelfReported: true } : {}) },
                    { ...job, id: 32, title: "Closed opportunity", acceptsApplications: false, applicationFormUrl: formUrl },
                ] } });
            } else if (path === "/api/v1/jobs/31/application") {
                expect(route.request().postDataJSON()).toEqual({ submittedFormUrl: formUrl });
                confirmations += 1;
                await route.fulfill({ json: { appliedAt, formSelfReported: true } });
            } else {
                throw new Error("Unexpected request " + path);
            }
        });
        await page.goto("/jobs");
        const card = page.getByRole("article").filter({ hasText: job.title });
        const apply = card.getByRole("link", { name: "Apply", exact: true });
        await expect(page.getByRole("link", { name: "Apply", exact: true })).toHaveCount(1);
        await expect(card.getByText("Prepare your CV.")).toBeVisible();
        const [form] = await Promise.all([page.waitForEvent("popup"), apply.press("Enter")]);
        await expect(form.getByRole("heading", { name: "Company form" })).toBeVisible();
        expect(confirmations).toBe(0);
        await expect(card.getByRole("status")).toBeEmpty();
        await form.close();
        await expect(page).toHaveURL(/\/jobs$/);
        await apply.press("Tab");
        const confirm = card.getByRole("button", { name: "I submitted the form" });
        await expect(confirm).toBeFocused();
        await page.keyboard.press("Enter");
        await expect(card.getByRole("status")).toContainText("Self-reported application recorded");
        await page.reload();
        await expect(card.getByRole("status").locator("time")).toHaveAttribute("datetime", appliedAt);
        expect(confirmations).toBe(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
}

test("publishing permission alone cannot open the applicant list", async ({ page }) => {
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { ...account, role: "admin", permissions: ["jobs.publish"] } });
        } else {
            throw new Error("Unexpected request " + path);
        }
    });
    await page.goto("/admin/jobs/31/applicants");
    await expect(page.getByRole("heading", { name: "Access required" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Job applicants" })).toHaveCount(0);
});
