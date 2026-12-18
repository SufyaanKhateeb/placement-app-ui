import { expect, test } from "@playwright/test";
import type { FormAnswers, PublishedForm } from "../src/routes/forms/api";
import type { AdminJob, Applicant, DeliveredJob, StudentApplication, StudentApplicationHistory } from "../src/routes/jobs/api";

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

for (const width of [1440, 390]) {
    test(`students find older and closed applications and open their history by keyboard at ${width}px`, async ({ page }) => {
        const older: StudentApplication = {
            id: 10, jobId: job.id, title: job.title, company: job.company, appliedAt,
            acceptsApplications: true, updatePending: true,
        };
        const closed: StudentApplication = {
            ...older, id: 11, jobId: 32, title: "Closed opportunity", acceptsApplications: false, updatePending: false,
        };
        const submittedAt = "2026-12-02T15:00:00Z";
        const history: StudentApplicationHistory = {
            ...older,
            submissions: [{ id: 121, kind: "retained", definition: form.definition, values: { question: "Earlier saved answer" } }],
        };
        await page.setViewportSize({ width, height: 844 });
        await page.route("**/api/v1/**", async route => {
            const url = new URL(route.request().url());
            const path = url.pathname;
            if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
                await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
            } else if (path === "/api/v1/jobs" || path === "/api/v1/jobs/application-updates") {
                await route.fulfill({ json: { items: [] } });
            } else if (path === "/api/v1/my-applications") {
                await route.fulfill({ json: url.searchParams.has("before")
                    ? { items: [{ ...older, updatePending: history.updatePending }] }
                    : { items: [closed], nextBefore: closed.id } });
            } else if (path === "/api/v1/my-applications/10") {
                await route.fulfill({ json: history });
            } else if (path === "/api/v1/my-applications/11") {
                await route.fulfill({ json: { ...closed, formSelfReported: true, submissions: [{ id: 122, kind: "retained" }] } });
            } else if (path === "/api/v1/my-applications/99") {
                await route.fulfill({ status: 404, json: { error: "Application unavailable." } });
            } else if (path === "/api/v1/jobs/31/application") {
                if (route.request().method() === "PUT") {
                    const input = route.request().postDataJSON();
                    expect(input).toMatchObject({ update: true, formId: form.id, version: form.version, values: { question: "Latest answer" } });
                    history.updatePending = false;
                    history.submissions.unshift({ id: 123, kind: "update", submittedAt, definition: form.definition, values: input.values });
                    await route.fulfill({ json: { appliedAt } });
                } else {
                    await route.fulfill({ json: { form, appliedAt, updatePending: history.updatePending } });
                }
            } else if (path === "/api/v1/notifications/unread") {
                await route.fulfill({ json: { count: 0 } });
            } else {
                throw new Error("Unexpected request " + path);
            }
        });

        await page.goto("/jobs");
        if (width < 768) await page.getByRole("button", { name: "Open navigation" }).press("Enter");
        await page.getByRole("link", { name: "My Applications", exact: true }).press("Enter");
        await expect(page.getByRole("heading", { name: "My Applications", exact: true })).toBeVisible();
        await expect(page.getByText("Applications closed", { exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: /Update application/ })).toHaveCount(0);
        await page.getByRole("link", { name: closed.title }).press("Enter");
        await expect(page.getByText(/Self-reported application recorded on/).locator("time")).toHaveAttribute("datetime", appliedAt);
        await expect(page.getByRole("link", { name: /Update application/ })).toHaveCount(0);

        await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "My Applications" }).press("Enter");
        await page.getByRole("button", { name: "Load more applications" }).press("Enter");
        await page.getByRole("link", { name: older.title, exact: true }).press("Enter");
        await expect(page.getByText("Earlier saved answer")).toBeVisible();
        const retained = page.getByRole("listitem").filter({ hasText: "Retained answers" });
        await expect(retained.getByText(/submission date and any earlier answer versions are unavailable/)).toBeVisible();
        await expect(retained.locator("time")).toHaveCount(0);
        await page.getByRole("link", { name: `Update application for ${older.title}` }).press("Enter");
        await page.getByLabel(/Why this role/).fill("Latest answer");
        await page.getByRole("button", { name: "Save updated application" }).press("Enter");
        await expect(page.getByText(/Application updated/)).toBeVisible();
        await page.getByRole("link", { name: "Application history" }).press("Enter");
        const latest = page.getByRole("listitem").filter({ hasText: "Latest saved answers" });
        await expect(latest.getByText("Latest answer")).toBeVisible();
        await expect(latest.locator("time")).toHaveAttribute("datetime", submittedAt);
        await expect(page.getByRole("link", { name: /Update application/ })).toHaveCount(0);
        await expect(page.getByText("Earlier saved answer")).toBeHidden();
        await retained.locator("summary").press("Enter");
        await expect(retained.getByText("Earlier saved answer")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

        await page.goto("/my-applications/99");
        await expect(page.getByRole("alert")).toHaveText("Application unavailable.");
        await expect(page.getByText("Latest answer")).toHaveCount(0);
    });
}

test("a student records an application and sees the receipt after reloading", async ({ page }) => {
    let recordedAt: string | undefined;
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
        } else if (path === "/api/v1/jobs/application-updates") {
            await route.fulfill({ json: { items: [] } });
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
        } else if (path === "/api/v1/notifications/unread") {
            await route.fulfill({ json: { count: 0 } });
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
    let listRequests = 0;
    let answerRequests = 0;
    // Count completed responses, excluding requests canceled by StrictMode remounts.
    page.on("requestfinished", request => {
        const path = new URL(request.url()).pathname;
        if (path === "/api/v1/admin/jobs/31/applicants") listRequests++;
        if (path === "/api/v1/admin/jobs/31/applicants/23/answers") answerRequests++;
    });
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
            const query = url.searchParams.get("q");
            const before = url.searchParams.get("before");
            if (before !== null) expect(before).toBe("23");
            await route.fulfill({ json: { title: job.title, company: job.company, ...(
                query === "absent" ? { items: [] } : !query && before === null ? { items: [applicant], nextBefore: 23 }
                    : { items: [{ ...applicant, id: 22, userId: 9, firstName: "Dev", email: "dev@example.invalid", hasAnswers: false }] }
            ) } });
        } else if (url.pathname === "/api/v1/admin/jobs/31/applicants/23/answers") {
            await route.fulfill({ json: { ...applicant, jobTitle: job.title, company: job.company, form, appliedAt, values: { question: "I enjoy Go" } } });
        } else if (url.pathname === "/api/v1/notifications/unread") {
            await route.fulfill({ json: { count: 0 } });
        } else {
            throw new Error("Unexpected request " + url.pathname);
        }
    });

    await page.goto("/admin/jobs");
    await expect(page.getByRole("button", { name: "New post" })).toHaveCount(0);
    await page.getByRole("link", { name: "View applicants for Software intern" }).click();
    await expect(page.getByRole("heading", { name: "Applicants", exact: true })).toBeVisible();
    const trail = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(trail.getByRole("link")).toHaveCount(1);
    await expect(trail.getByRole("link", { name: "Manage posts" })).toHaveAttribute("href", "/admin/jobs");
    await expect(trail.locator('[aria-current="page"]')).toHaveText("Applicants");
    await expect(page.getByText("asha@example.invalid")).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("1 applicant loaded");
    expect(answerRequests).toBe(0);
    await page.getByRole("button", { name: "Load more applicants" }).click();
    await expect(page.getByRole("list", { name: "Job applicants" }).getByRole("listitem")).toHaveCount(2);
    await expect(page.getByText("dev@example.invalid")).toBeVisible();
    expect(answerRequests).toBe(0);
    const view = page.getByRole("link", { name: "View answers" });
    await view.press("Enter");
    await expect(page).toHaveURL(/\/admin\/jobs\/31\/applicants\/23\/answers$/);
    await expect(page.getByRole("heading", { name: "Asha Rao" })).toBeVisible();
    await expect(page.getByLabel(/Why this role/)).toHaveValue("I enjoy Go");
    await expect(page.getByRole("list", { name: "Job applicants" })).toHaveCount(0);
    await expect(trail.locator('[aria-current="page"]')).toHaveText("Answers");
    expect(answerRequests).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.getByRole("button", { name: "Load more applicants" })).toHaveCount(0);
    await trail.getByRole("link", { name: "Applicants" }).click();
    await expect(view).toBeFocused();
    await expect(page.getByText("dev@example.invalid")).toBeVisible();
    expect(listRequests).toBe(2);
    await expect(trail).toBeVisible();
    const row = page.getByRole("listitem").filter({ hasText: "asha@example.invalid" });
    for (const width of [800, 1440, 1920]) {
        await page.setViewportSize({ width, height: 850 });
        await expect(trail).toBeVisible();
        const applied = await page.getByText("Applied", { exact: true }).filter({ visible: true }).boundingBox();
        const answers = await page.getByText("Answers", { exact: true }).boundingBox();
        const date = await row.locator("time").boundingBox();
        const button = await row.getByRole("link", { name: "View answers" }).boundingBox();
        expect(date!.x).toBeCloseTo(applied!.x);
        expect(button!.x + button!.width).toBeCloseTo(answers!.x + answers!.width);
        expect(button!.y + button!.height / 2).toBeCloseTo(date!.y + date!.height / 2, 0);
    }
    const search = page.getByRole("searchbox", { name: "Search applicants" });
    await search.fill("DEV@");
    await expect(page.getByText("asha@example.invalid")).toHaveCount(0);
    await expect(page.getByText("dev@example.invalid")).toBeVisible();
    await search.fill("absent");
    await expect(page.getByText("No matching applicants.")).toBeVisible();
    await page.goto("/admin/jobs/31/applicants/23/answers");
    await expect(page.getByLabel(/Why this role/)).toHaveValue("I enjoy Go");
    expect(answerRequests).toBe(2);
    expect(listRequests).toBe(4);
    await trail.getByRole("link", { name: "Manage posts" }).click();
    await expect(page.getByRole("heading", { name: "Manage posts" })).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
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
            } else if (path === "/api/v1/jobs/application-updates") {
                await route.fulfill({ json: { items: [] } });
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
            } else if (path === "/api/v1/notifications/unread") {
                await route.fulfill({ json: { count: 0 } });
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
        await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Opportunity" })).toHaveAttribute("href", "/jobs/31");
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
        await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Jobs", exact: true }).press("Enter");
        await expect(card.getByRole("status")).toContainText("Application recorded");
        expect(submissions).toBe(1);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
}

for (const width of [1440, 390]) {
    test(`an older application can be updated twice by keyboard at ${width}px`, async ({ page }) => {
        let current = form;
        let savedVersion = 0;
        let values: FormAnswers = {};
        const newerJob = { ...job, id: 55, title: "Newer job" };
        await page.setViewportSize({ width, height: 844 });
        await page.route("**/api/v1/**", async route => {
            const { pathname } = new URL(route.request().url());
            switch (pathname) {
                case "/api/v1/auth/sessions/current/renewals":
                case "/api/v1/users/me":
                    await route.fulfill({ json: { ...account, role: "user", permissions: [] } });
                    break;
                case "/api/v1/jobs":
                    await route.fulfill({ json: { items: [newerJob], nextBefore: newerJob.id } });
                    break;
                case "/api/v1/jobs/application-updates":
                    await route.fulfill({ json: { items: savedVersion !== current.version
                        ? [{ id: job.id, title: job.title, company: job.company }] : [] } });
                    break;
                case "/api/v1/jobs/31/application": {
                    if (route.request().method() === "GET") {
                        await route.fulfill({ json: { form: current, appliedAt, jobTitle: job.title, company: job.company, values,
                            updatePending: savedVersion !== current.version } });
                        break;
                    }
                    const body = route.request().postDataJSON();
                    expect(body).toMatchObject({ update: true, formId: form.id });
                    if (body.version !== current.version) {
                        await route.fulfill({ status: 409, json: { code: "version_changed" } });
                        break;
                    }
                    if (current.definition.fields.some(field => field.required && !body.values[field.id])) {
                        await route.fulfill({ status: 422, json: { code: "invalid_answers", errors: { question: "Enter an answer." } } });
                        break;
                    }
                    values = body.values;
                    savedVersion = body.version;
                    await route.fulfill({ json: { appliedAt } });
                    break;
                }
                case "/api/v1/notifications/unread":
                    await route.fulfill({ json: { count: 0 } });
                    break;
                default:
                    throw new Error("Unexpected request " + pathname);
            }
        });

        const pending = page.getByRole("region", { name: "Application updates" });
        const openUpdate = pending.getByRole("link", { name: "Update application for Software intern" });
        const save = page.getByRole("button", { name: "Save updated application" });
        const question = page.getByLabel(/Why this role/);
        await page.goto("/jobs");
        await expect(page.getByRole("article").filter({ hasText: job.title })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Apply", exact: true })).toHaveCount(1);
        await expect(openUpdate).toBeVisible();
        await page.reload();
        await openUpdate.press("Enter");
        await expect(question).toHaveValue("");
        await save.press("Enter");
        await expect(question).toHaveAttribute("aria-invalid", "true");
        await question.fill("I enjoy Go");
        await save.press("Enter");
        await expect(page.getByRole("status").filter({ hasText: "Application updated." }).locator("time"))
            .toHaveAttribute("datetime", appliedAt);
        await expect(question).toBeDisabled();

        const back = page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Jobs", exact: true });
        await back.press("Enter");
        await expect(page.getByRole("article").filter({ hasText: newerJob.title })).toBeVisible();
        await expect(pending).toHaveCount(0);
        const newField = { id: "start", label: "When can you start?", type: "text", required: true } as const;
        current = { ...form, version: 3, definition: { ...form.definition, fields: [...form.definition.fields, newField] } };
        await page.reload();
        await openUpdate.press("Enter");
        await expect(question).toHaveValue("I enjoy Go");
        await expect(page.getByLabel(/When can you start/)).toHaveValue("");

        current = { ...current, version: 4, definition: { ...form.definition, fields: [
            ...form.definition.fields, { ...newField, label: "What is your earliest start date?" },
        ] } };
        await page.getByLabel(/When can you start/).fill("Next month");
        await save.press("Enter");
        await page.getByRole("button", { name: "Open current form" }).press("Enter");
        await expect(question).toHaveValue("I enjoy Go");
        const latestQuestion = page.getByLabel(/earliest start date/);
        await expect(latestQuestion).toHaveValue("");
        await latestQuestion.fill("June 1");
        await save.press("Enter");
        await expect(latestQuestion).toBeDisabled();
        expect(values).toEqual({ question: "I enjoy Go", start: "June 1" });
        await back.press("Enter");
        await expect(page.getByRole("article").filter({ hasText: newerJob.title })).toBeVisible();
        await expect(pending).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
}

test("publishing permission alone cannot open applicants or answers", async ({ page }) => {
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { ...account, role: "admin", permissions: ["jobs.publish"] } });
        } else if (path === "/api/v1/notifications/unread") {
            await route.fulfill({ json: { count: 0 } });
        } else {
            throw new Error("Unexpected request " + path);
        }
    });
    await page.goto("/admin/jobs/31/applicants");
    await expect(page.getByRole("heading", { name: "Access required" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Job applicants" })).toHaveCount(0);
    await page.goto("/admin/jobs/31/applicants/23/answers");
    await expect(page.getByRole("heading", { name: "Access required" })).toBeVisible();
});
