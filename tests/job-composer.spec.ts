import { expect, test, type Page } from "@playwright/test";
import type { AdminJob, JobAudience } from "../src/routes/jobs/api";
import type { AdminForm, PublishedForm } from "../src/routes/forms/api";

const roles = [
    { id: 4, key: "engineering", name: "Engineering students" },
    { id: 7, key: "design", name: "Design students" },
];
const draft: AdminJob = {
    id: 31, kind: "job", location: "", revision: 1, applicationRevision: 1, recipientCount: 0, company: "Northstar", title: "Software intern",
    description: "Join the product team.", requirements: "", contact: "", applicationInstructions: "",
};
const applicationForm: PublishedForm = {
    id: 41, version: 2,
    definition: {
        title: "Company questions", description: "", fields: [{ id: "question", label: "Why this role?", type: "text", required: true }],
    },
};
const formChoices = [{ id: applicationForm.id, version: applicationForm.version, title: applicationForm.definition.title }];

async function selectApplicationForm(page: Page) {
    const picker = page.getByRole("combobox", { name: "Application form (optional)" });
    await expect(picker.getByRole("option", { name: "Company questions (v2)" })).toBeAttached();
    // Native selects handle ArrowDown differently across platforms. Use keyboard typeahead.
    await picker.pressSequentially("Company");
    await expect(picker).toHaveValue("41:2");
}

for (const scenario of [
    { name: "role-only", width: 1440, audience: { verifiedUsers: false, roleIds: [4] }, estimate: 11, delivered: 11 },
    { name: "verified-only", width: 390, audience: { verifiedUsers: true, roleIds: [] }, estimate: 23, delivered: 23 },
    { name: "combined", width: 390, audience: { verifiedUsers: true, roleIds: [4, 7] }, estimate: 23, delivered: 22 },
    { name: "blank post", width: 390, audience: { verifiedUsers: true, roleIds: [] }, estimate: 23, delivered: 23 },
] satisfies { name: string; width: number; audience: JobAudience; estimate: number; delivered: number }[]) {
    test(`admins review and publish a ${scenario.name} draft`, async ({ page }) => {
        const blank = scenario.name === "blank post";
        await page.emulateMedia({ reducedMotion: blank ? "reduce" : "no-preference" });
        const textLabel = blank ? "Post text" : "About the role";
        const postText = blank ? "Placement briefing. ".repeat(16) + "Details at https://example.invalid/briefing." : "Work on a student-facing product.";
        await page.setViewportSize({ width: scenario.width, height: 844 });
        let posting = { ...draft };
        await page.route("**/api/v1/**", async route => {
            const { pathname: path, searchParams } = new URL(route.request().url());
            if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
                await route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                    role: "admin", permissions: ["jobs.publish"], verified: false } });
            } else if (path.endsWith("/admin/jobs")) {
                if (route.request().method() === "POST") {
                    const input = route.request().postDataJSON();
                    expect(input).toMatchObject({ kind: blank ? "post" : "job", description: postText });
                    expect(input).not.toHaveProperty("audience");
                    posting = { ...posting, ...input };
                    await route.fulfill({ status: 201, json: posting });
                } else {
                    await route.fulfill({ json: { items: [posting] } });
                }
            } else if (path.endsWith("/31")) {
                await route.fulfill({ json: posting });
            } else if (path.endsWith("/academic-sources")) {
                await route.fulfill({ json: ["registrar"] });
            } else if (path.endsWith("/audience-roles")) {
                await route.fulfill({ json: roles });
            } else if (path.endsWith("/company-icon")) {
                expect(searchParams.get("domain")).toBe("northstar.example");
                await route.fulfill({ status: 404 });
            } else if (path.endsWith("/application-forms")) {
                await route.fulfill({ json: formChoices });
            } else if (path.endsWith("/application-forms/41/2")) {
                await route.fulfill({ json: applicationForm });
            } else if (path.endsWith("/audience-preview")) {
                const audience = route.request().postDataJSON() as JobAudience;
                const count = JSON.stringify(audience) === JSON.stringify(scenario.audience) ? scenario.estimate : 1;
                await route.fulfill({ json: { recipientCount: count } });
            } else if (path.endsWith("/31/draft")) {
                const payload = route.request().postDataJSON();
                expect(payload.revision).toBe(posting.revision);
                posting = { ...posting, ...payload, revision: posting.revision + 1 };
                await route.fulfill({ json: posting });
            } else if (path.endsWith("/31/publication")) {
                expect(route.request().postDataJSON()).toEqual({ revision: posting.revision, audience: scenario.audience });
                posting = { ...posting, publishedAt: "2030-01-01T12:00:00Z", recipientCount: scenario.delivered, audience: scenario.audience };
                await route.fulfill({ json: posting });
            } else {
                await route.fulfill({ status: 404 });
            }
        });

        await page.goto("/admin/jobs");
        if (scenario.name === "combined") {
            await page.getByRole("button", { name: "Published", exact: true }).click();
            await expect(page.getByText("No posts match these filters.")).toBeVisible();
            await page.getByRole("button", { name: "Drafts" }).click();
            const search = page.getByRole("searchbox", { name: "Search posts" });
            await search.fill("northstar");
            await expect(page.getByRole("link", { name: /Software intern/ })).toBeVisible();
            await search.fill("unrelated");
            await page.getByRole("button", { name: "Clear filters" }).click();
            await expect(search).toHaveValue("");
        }
        if (blank) {
            await page.getByRole("button", { name: "New post" }).click();
            await expect(page.getByRole("button", { name: "Blank post" })).toHaveAttribute("aria-pressed", "true");
            await expect(page.getByLabel("Company")).toHaveCount(0);
        } else if (scenario.name === "role-only") {
            await page.getByRole("button", { name: "New post" }).click();
            await page.getByRole("button", { name: "Job opportunity", exact: true }).press("Enter");
            await page.getByLabel("Company").fill("Northstar");
            await page.getByLabel("Job title").fill("Software intern");
        } else {
            await page.getByRole("link", { name: /Software intern/ }).click();
            await expect(page.getByLabel("Company")).toHaveValue("Northstar");
            await expect(page.getByLabel("About the role")).toHaveValue("Join the product team.");
        }
        if (scenario.name === "combined") {
            await page.getByLabel("Student data source").selectOption("registrar");
            await page.getByLabel("Minimum CGPA").fill("7.5");
            await page.getByLabel("Scale maximum").fill("10");
            await page.getByLabel("No active backlogs").check();
        }
        await page.getByLabel(textLabel).fill(postText);
        if (!blank) await page.getByLabel("Source email domain").fill("Northstar.Example");
        await page.getByRole("button", { name: "Save draft" }).click();
        await expect(page.getByText("Draft saved.")).toBeVisible();
        await expect(page).toHaveURL(/admin\/jobs\/31$/);
        await page.reload();
        if (scenario.name === "combined") {
            await expect(page.getByLabel("Minimum CGPA")).toHaveValue("7.5");
            await expect(page.getByLabel("No active backlogs")).toBeChecked();
            expect(posting).toMatchObject({ academicSource: "registrar", gradingScale: 10, minimumCgpa: 7.5, noActiveBacklogs: true });
        }
        await expect(page.getByLabel(textLabel)).toHaveValue(postText);
        if (!blank) await expect(page.getByLabel("Source email domain")).toHaveValue("northstar.example");
        if (blank) {
            await expect(page.getByText(/Long post/)).toBeVisible();
            await page.getByLabel(textLabel).press("Control+Home");
            await page.getByRole("button", { name: "Emoji" }).press("Enter");
            await page.getByRole("button", { name: "Insert Announcement" }).press("Enter");
            await expect(page.getByLabel(textLabel)).toBeFocused();
            await page.getByRole("button", { name: "Location" }).press("Enter");
            await page.getByLabel("Post location").fill("Room 104");
        } else {
            await page.getByLabel("Application notes (optional)").fill("Send a CV to the placement office.");
            await selectApplicationForm(page);
        }
        const search = page.getByRole("searchbox", { name: "Search roles" });
        for (const role of roles.filter(role => scenario.audience.roleIds.includes(role.id))) {
            await search.fill(role.key);
            await expect(page.getByRole("group", { name: "Matching roles" }).getByRole("checkbox")).toHaveCount(1);
            await search.press("Tab");
            const checkbox = page.getByRole("checkbox", { name: role.name });
            await expect(checkbox).toBeFocused();
            await page.keyboard.press("Space");
            await expect(checkbox).toBeChecked();
        }
        if (scenario.audience.verifiedUsers) {
            const verified = page.getByRole("checkbox", { name: "All verified users" });
            await verified.focus();
            await page.keyboard.press("Space");
            await expect(verified).toBeChecked();
        }
        const preview = page.getByRole("button", { name: "Preview and review" });
        await preview.press("Enter");
        await expect(page.getByRole("heading", { name: "Review post" })).toBeFocused();
        const card = page.getByRole("article");
        const step = page.locator("main .workspace-view-enter").filter({ has: card });
        await expect(step).toHaveCSS("animation-name", blank ? "none" : "workspace-view-enter");
        if (!blank) {
            await expect(step).toHaveCSS("animation-duration", "0.12s");
            await expect(step).toHaveCSS("animation-timing-function", "ease-out");
        }
        if (blank) {
            await expect(card).toContainText("📢");
            await expect(card).toContainText("Room 104");
            await card.getByRole("button", { name: "Show more description" }).press("Enter");
            await expect(card.getByRole("link", { name: "https://example.invalid/briefing" })).toHaveAttribute("href", "https://example.invalid/briefing");
        } else {
            await expect(card).toContainText("Send a CV to the placement office.");
            await expect(card.getByRole("button", { name: "Apply", exact: true })).toBeDisabled();
            await expect(card.getByText("N", { exact: true })).toBeVisible();
            await card.locator("summary").filter({ hasText: "Preview application form" }).press("Enter");
            await expect(card.getByLabel(/Why this role/)).toBeVisible();
        }
        const audience = page.getByRole("list", { name: "Selected audience" });
        const selected = roles.filter(role => scenario.audience.roleIds.includes(role.id)).map(role => role.name);
        await expect(audience.getByRole("listitem")).toHaveText(scenario.audience.verifiedUsers ? ["All verified users", ...selected] : selected);
        await expect(page.getByText(`Estimated delivery to ${scenario.estimate} students`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(scenario.width);

        await page.getByRole("button", { name: "Back to editor" }).press("Enter");
        await expect(page.getByRole("heading", { name: "Compose post" })).toBeFocused();
        await expect(page.locator("main form").first()).toHaveCSS("animation-name", blank ? "none" : "workspace-view-enter");
        if (blank) {
            await expect(page.getByLabel("Post location")).toHaveValue("Room 104");
        } else {
            await expect(page.getByLabel("Application notes (optional)")).toHaveValue("Send a CV to the placement office.");
        }
        await preview.press("Enter");
        const publish = page.getByRole("button", { name: "Publish post" });
        await expect(publish).toBeEnabled();
        await publish.press("Enter");
        await expect(page.getByRole("heading", { name: "Post published" })).toBeFocused();
        await expect(page.getByText(`Delivered to ${scenario.delivered} students.`)).toBeVisible();
        expect(posting.applicationFormId).toBe(blank ? undefined : 41);
        expect(posting.applicationFormVersion).toBe(blank ? undefined : 2);
    });
}

for (const width of [1440, 390]) {
    test(`a coordinator can attach a form by keyboard without republishing at ${width}px`, async ({ page }) => {
        let posting: AdminJob = {
            ...draft, applicationInstructions: "clik apply", publishedAt: "2026-12-01T12:00:00Z", recipientCount: 12,
            audience: { verifiedUsers: true, roleIds: [] },
        };
        await page.setViewportSize({ width, height: 844 });
        await page.route("**/api/v1/**", async route => {
            const path = new URL(route.request().url()).pathname;
            if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
                await route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                    role: "admin", permissions: ["jobs.publish"], verified: false } });
            } else if (path.endsWith("/admin/jobs")) {
                await route.fulfill({ json: { items: [posting] } });
            } else if (path.endsWith("/31")) {
                await route.fulfill({ json: posting });
            } else if (path.endsWith("/audience-roles")) {
                await route.fulfill({ json: roles });
            } else if (path.endsWith("/application-forms")) {
                await route.fulfill({ json: formChoices });
            } else if (path.endsWith("/application-forms/41/2")) {
                await route.fulfill({ json: applicationForm });
            } else if (path.endsWith("/31/application-details")) {
                expect(route.request().method()).toBe("PUT");
                const { revision, ...details } = route.request().postDataJSON();
                expect(revision).toBe(posting.applicationRevision);
                expect(details).toEqual({ applicationInstructions: "", applicationFormId: 41, applicationFormVersion: 2 });
                posting = { ...posting, ...details, applicationRevision: revision + 1 };
                await route.fulfill({ json: posting });
            } else if (path === "/api/v1/notifications/unread") {
                await route.fulfill({ json: { count: 0 } });
            } else {
                throw new Error("Unexpected request " + path);
            }
        });

        await page.goto("/admin/jobs");
        await page.getByRole("link", { name: /Software intern/ }).press("Enter");
        await expect(page.getByText("clik apply")).toBeVisible();
        const editor = page.getByRole("button", { name: "Edit application details" });
        await editor.press("Enter");
        await page.keyboard.press("Tab");
        const form = page.getByRole("combobox", { name: "Application form (optional)" });
        await expect(form).toBeFocused();
        await selectApplicationForm(page);
        await page.getByLabel("Application notes (optional)").clear();
        await page.getByRole("button", { name: "Save application details" }).press("Enter");
        await expect(page.getByText("Application details saved.")).toBeVisible();
        await expect(page.getByText("clik apply")).toHaveCount(0);
        await expect(page.getByText("Delivered to 12 students.")).toBeVisible();
        await page.reload();
        await expect(page.locator("summary").filter({ hasText: "Preview application form" })).toContainText("Company questions");
        await expect(page.getByText("clik apply")).toHaveCount(0);
    });
}

test("admins create and publish a job application form with the existing builder", async ({ page }) => {
    let form: AdminForm = {
        id: 41, revision: 1, jobApplication: true, draft: { title: "Untitled form", description: "", fields: [] },
        publishedVersion: 0, published: null,
    };
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        switch (path) {
            case "/api/v1/auth/sessions/current/renewals":
            case "/api/v1/users/me":
                await route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                    role: "admin", permissions: ["forms.manage"], verified: false } });
                break;
            case "/api/v1/admin/forms":
                if (route.request().method() === "POST") {
                    expect(route.request().postDataJSON()).toEqual({ jobApplication: true });
                    await route.fulfill({ status: 201, json: form });
                } else {
                    await route.fulfill({ json: [] });
                }
                break;
            case "/api/v1/admin/forms/41":
                await route.fulfill({ json: form });
                break;
            case "/api/v1/admin/forms/41/draft": {
                const payload = route.request().postDataJSON();
                form = { ...form, draft: payload.draft, revision: form.revision + 1 };
                await route.fulfill({ json: { draft: form.draft, revision: form.revision } });
                break;
            }
            case "/api/v1/admin/forms/41/versions":
                expect(route.request().postDataJSON()).toEqual({ revision: form.revision });
                form = { ...form, published: form.draft, draft: null, publishedVersion: 1, revision: form.revision + 1 };
                await route.fulfill({ status: 201, json: form });
                break;
            case "/api/v1/notifications/unread":
                await route.fulfill({ json: { count: 0 } });
                break;
            default:
                throw new Error("Unexpected request " + path);
        }
    });
    await page.goto("/admin/forms");
    await page.getByRole("button", { name: "New job application form" }).press("Enter");
    await expect(page.getByText("Job application form", { exact: true })).toBeVisible();
    await page.getByLabel("Title", { exact: true }).fill("Company questions");
    await page.getByRole("button", { name: "Add field" }).press("Enter");
    await page.getByRole("menuitem", { name: "Text", exact: true }).press("Enter");
    await page.getByLabel("Field label").fill("Why this role?");
    await page.getByRole("checkbox", { name: "Required answer" }).press("Space");
    await page.getByRole("button", { name: "Save draft" }).press("Enter");
    await expect(page.getByText("Draft saved.")).toBeVisible();
    await page.getByRole("button", { name: "Publish", exact: true }).press("Enter");
    await expect(page.getByText("Published version 1.")).toBeVisible();
    expect(form.published?.fields[0]).toMatchObject({ label: "Why this role?", type: "text", required: true });
});

test("student feed rechecks access before showing cached jobs and blocks the composer", async ({ page }) => {
    let eligible = true;
    let finishRefresh!: () => void;
    const refresh = new Promise<void>(resolve => { finishRefresh = resolve; });
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: { id: 8, firstName: "Test", lastName: "Student", email: "student@example.invalid",
                role: "user", permissions: ["jobs.publish"], verified: true } });
        } else if (path === "/api/v1/jobs/application-updates" || path === "/api/v1/my-applications") {
            await route.fulfill({ json: { items: [] } });
        } else if (path === "/api/v1/jobs") {
            if (!eligible) await refresh;
            await route.fulfill({ json: { items: eligible ? [draft] : [] } });
        } else if (path === "/api/v1/notifications/unread") {
            await route.fulfill({ json: { count: 0 } });
        } else {
            throw new Error("Unexpected request " + path);
        }
    });
    await page.goto("/jobs");
    await expect(page.getByRole("article").getByRole("heading", { name: draft.title })).toBeVisible();
    eligible = false;
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await page.getByRole("link", { name: "Jobs", exact: true }).click();
    const spinner = page.getByRole("status", { name: "Loading jobs" });
    await expect(spinner).toBeVisible();
    await expect(spinner).toHaveCSS("animation-name", "spin");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(spinner).toHaveCSS("animation-name", "none");
    await expect(page.getByText("Loading jobs…")).toHaveCount(0);
    await expect(page.getByRole("article")).toHaveCount(0);
    finishRefresh();
    await expect(spinner).toHaveCount(0);
    await expect(page.getByText("No job opportunities yet")).toBeVisible();
    await page.goto("/admin/jobs/31");
    await expect(page.getByRole("heading", { name: "Access required" })).toBeVisible();
});

test("opening, leaving and previewing a post write nothing before direct publication", async ({ page }) => {
    const writes: unknown[] = [];
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            return route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Admin", email: "admin@example.invalid",
                role: "admin", permissions: ["jobs.publish"], verified: false } });
        }
        if (path.endsWith("/audience-preview")) return route.fulfill({ json: { recipientCount: 3 } });
        if (path.endsWith("/audience-roles")) return route.fulfill({ json: roles });
        if (path.endsWith("/admin/jobs") && route.request().method() === "GET") return route.fulfill({ json: { items: [] } });
        if (route.request().method() === "POST") {
            const body = route.request().postDataJSON();
            writes.push(body);
            return route.fulfill({ status: 201, json: { ...draft, ...body, publishedAt: "2030-01-01T12:00:00Z", recipientCount: 3 } });
        }
        return route.fulfill({ status: 404 });
    });
    await page.goto("/admin/jobs");
    const start = page.getByRole("button", { name: "New post" });
    await start.click();
    await expect(page.getByText("Unsaved", { exact: true })).toBeVisible();
    await page.getByLabel("Post text").fill("Discard me");
    await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Manage posts" }).click();
    await start.click();
    await expect(page.getByLabel("Post text")).toHaveValue("");
    await page.getByLabel("Post text").fill("Campus event");
    await page.getByRole("checkbox", { name: "All verified users" }).check();
    await page.getByRole("button", { name: "Preview and review" }).click();
    const publish = page.getByRole("button", { name: "Publish post" });
    await expect(publish).toBeEnabled();
    expect(writes).toEqual([]);
    await publish.click();
    await expect(page.getByRole("heading", { name: "Post published" })).toBeVisible();
    expect(writes).toEqual([expect.objectContaining({ description: "Campus event", audience: { verifiedUsers: true, roleIds: [] } })]);
});

for (const admin of [true, false]) {
    test(`confirm deletion in ${admin ? "Manage posts" : "My posts"}`, async ({ page }) => {
        await page.setViewportSize({ width: admin ? 1440 : 390, height: 844 });
        const path = admin ? "/admin/jobs" : "/my-posts";
        const deleted: string[] = [];
        await page.route("**/api/v1/**", async route => {
            const url = new URL(route.request().url()).pathname;
            if (url.endsWith("/renewals") || url.endsWith("/users/me")) {
                return route.fulfill({ json: { id: 7, firstName: "Test", lastName: "Author", email: "author@example.invalid",
                    role: admin ? "admin" : "user", permissions: ["jobs.publish"], verified: true } });
            }
            if (route.request().method() === "DELETE") {
                deleted.push(url);
                return route.fulfill({ status: 204 });
            }
            if (url.endsWith(path)) return route.fulfill({ json: { items: deleted.length ? [] : [{ ...draft, publishedAt: admin ? "2030-01-01T12:00:00Z" : undefined }] } });
            return route.fulfill({ json: { items: [] } });
        });
        await page.goto(admin ? path : "/jobs");
        if (!admin) {
            await page.getByRole("link", { name: "My posts" }).click();
            await expect(page.getByRole("button", { name: "New post" })).toHaveCount(0);
        }
        const remove = page.getByRole("button", { name: "Delete Software intern" });
        const row = page.getByRole("listitem").filter({ has: remove });
        await expect(row).toHaveCSS("padding-block-start", "8px");
        await expect(row).toHaveCSS("padding-inline-start", "12px");
        await expect(remove).toHaveCSS("height", "36px");
        await remove.click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("button", { name: "Cancel" }).click();
        expect(deleted).toEqual([]);
        await remove.click();
        await dialog.getByRole("button", { name: "Delete" }).click();
        await expect(page.getByText("No posts yet")).toBeVisible();
        expect(deleted).toEqual(["/api/v1" + path + "/31"]);
    });
}
