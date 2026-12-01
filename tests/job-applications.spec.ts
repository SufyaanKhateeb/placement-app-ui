import { expect, test } from "@playwright/test";
import type { FormAnswers, PublishedForm } from "../src/routes/forms/api";
import type { AdminJob, Applicant, DeliveredJob } from "../src/routes/jobs/api";

const appliedAt = "2026-12-01T12:00:00Z";
const job: DeliveredJob = {
    id: 31, kind: "job", location: "", company: "Northstar", title: "Software intern",
    description: "Join the product team.", requirements: "", contact: "", applicationInstructions: "",
    publishedAt: "2026-11-30T12:00:00Z", acceptsApplications: true,
};
const account = { id: 8, firstName: "Test", lastName: "User", email: "test@example.invalid", verified: true };
const form: PublishedForm = {
    id: 41, version: 2,
    definition: { title: "Company questions", description: "", fields: [{ id: "question", label: "Why this role?", type: "text", required: true }] },
};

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
    const applicant: Applicant = { id: 23, userId: 8, firstName: "Asha", lastName: "Rao", email: "asha@example.invalid", appliedAt, hasAnswers: true };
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
                    : { items: [{ ...applicant, id: 22, userId: 9, firstName: "Dev", email: "dev@example.invalid", hasAnswers: false }] }
            ) } });
        } else if (url.pathname === "/api/v1/admin/jobs/31/applicants/23/answers") {
            await route.fulfill({ json: { form, appliedAt, values: { question: "I enjoy Go" } } });
        } else {
            throw new Error("Unexpected request " + url.pathname);
        }
    });

    await page.goto("/admin/jobs");
    await expect(page.getByRole("button", { name: "New post" })).toHaveCount(0);
    await page.getByRole("link", { name: "View applicants for Software intern" }).click();
    await expect(page.getByRole("heading", { name: "Applicants", exact: true })).toBeVisible();
    await expect(page.getByText("asha@example.invalid")).toBeVisible();
    await page.getByRole("button", { name: "View answers" }).press("Enter");
    await expect(page.getByLabel(/Why this role/)).toHaveValue("I enjoy Go");
    await page.getByRole("button", { name: "Load more applicants" }).click();
    await expect(page.getByRole("list", { name: "Job applicants" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("dev@example.invalid")).toBeVisible();
    await expect(page.getByRole("button", { name: "Hide answers" })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Load more applicants" })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

for (const width of [1440, 390]) {
    test(`a student completes an in-app application form at ${width}px`, async ({ page }) => {
        let values: FormAnswers | undefined;
        let submissions = 0;
        await page.setViewportSize({ width, height: 844 });
        await page.route("**/api/v1/**", async route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
                await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
            } else if (path === "/api/v1/jobs") {
                await route.fulfill({ json: { items: [
                    { ...job, applicationFormId: form.id, applicationFormVersion: form.version, applicationInstructions: "Prepare your CV.",
                        ...(values ? { appliedAt } : {}) },
                    { ...job, id: 32, title: "Closed opportunity", acceptsApplications: false, applicationFormId: form.id },
                ] } });
            } else if (path === "/api/v1/jobs/31/application") {
                if (route.request().method() === "GET") {
                    await route.fulfill({ json: { form, jobTitle: job.title, company: job.company, ...(values ? { values, appliedAt } : {}) } });
                } else {
                    const body = route.request().postDataJSON();
                    expect(body).toMatchObject({ formId: form.id, version: form.version });
                    if (!body.values.question) {
                        await route.fulfill({ status: 422, json: { code: "invalid_answers", errors: { question: "Enter an answer." } } });
                    } else {
                        values = body.values;
                        submissions += 1;
                        await route.fulfill({ json: { appliedAt } });
                    }
                }
            } else {
                throw new Error("Unexpected request " + path);
            }
        });
        await page.goto("/jobs");
        const card = page.getByRole("article").filter({ hasText: job.title });
        const apply = card.getByRole("link", { name: "Apply", exact: true });
        await expect(page.getByRole("link", { name: "Apply", exact: true })).toHaveCount(1);
        await expect(card.getByText("Prepare your CV.")).toBeVisible();
        await apply.press("Enter");
        await expect(page).toHaveURL(/\/jobs\/31\/application$/);
        await expect(page.getByRole("heading", { name: "Company questions" })).toBeVisible();
        await expect(page.getByText("Software intern · Northstar")).toBeVisible();
        expect(submissions).toBe(0);
        const answer = page.getByLabel(/Why this role/);
        const submit = page.getByRole("button", { name: "Submit application" });
        await submit.press("Enter");
        await expect(answer).toHaveAttribute("aria-invalid", "true");
        await expect(page.getByText("Enter an answer.")).toBeVisible();
        await answer.fill("I enjoy Go");
        await submit.press("Enter");
        const receipt = page.getByRole("status").filter({ hasText: "Application recorded" });
        await expect(receipt).toBeVisible();
        await page.reload();
        await expect(receipt.locator("time")).toHaveAttribute("datetime", appliedAt);
        await expect(answer).toHaveValue("I enjoy Go");
        await expect(submit).toHaveCount(0);
        await page.getByRole("link", { name: "Job opportunities" }).press("Enter");
        await expect(card.getByRole("status")).toContainText("Application recorded");
        expect(submissions).toBe(1);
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
