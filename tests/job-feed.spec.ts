import { expect, test } from "@playwright/test";
import type { DeliveredJob } from "../src/routes/jobs/api";

const icon = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABDQottAAAAABJRU5ErkJggg==", "base64");
const job: DeliveredJob = {
    id: 31, kind: "job", company: "Northstar Labs", title: "Software intern", sourceDomain: "northstar.example",
    location: "Bengaluru", requirements: "Available for the summer",
    deadline: "2099-05-01T12:00:00Z", publishedAt: "2026-12-01T12:00:00Z",
    description: "Join the product team. ".repeat(17) + "Read the team's notes at https://example.invalid/role.",
    contact: "", applicationInstructions: "", acceptsApplications: true, applicationFormId: 41,
};
const closedJob = {
    ...job, id: 32, company: "Orbit Works", title: "Closed internship", sourceDomain: "orbit.example",
    acceptsApplications: false, appliedAt: "2026-12-02T12:00:00Z",
};
const ambiguous = { ...job, id: 33, company: "Moon Studios", title: "Graduate trainee", sourceDomain: "gmail.com" };
const noSource = { ...job, id: 34, minimumCgpa: 7.5, gradingScale: 10, noActiveBacklogs: true, eligibilityReason: "CGPA is missing.", company: "Aster", title: "Data intern", sourceDomain: undefined };

for (const width of [390, 1440]) {
    test(`students can scan, expand and open scoped job cards at ${width}px`, async ({ page }) => {
        const iconRequests = new Set<string>();
        await page.setViewportSize({ width, height: 844 });
        await page.route("**/api/v1/**", async route => {
            const { pathname, searchParams } = new URL(route.request().url());
            if (pathname.endsWith("/renewals") || pathname.endsWith("/users/me")) {
                await route.fulfill({ json: { id: 8, firstName: "Test", lastName: "Student", email: "student@example.invalid", role: "user", verified: true, permissions: [] } });
            } else if (pathname === "/api/v1/jobs") {
                const q = searchParams.get("q");
                const items = q === "Orbit" ? [closedJob] : q ? [] : [job, closedJob, ambiguous, noSource];
                await route.fulfill({ json: { items } });
            } else if (pathname.endsWith("/company-icon")) {
                iconRequests.add(pathname);
                expect(route.request().headers().referer).toBeUndefined();
                await route.fulfill(pathname.endsWith("/31/company-icon")
                    ? { status: 200, contentType: "image/png", body: icon }
                    : { status: 404 });
            } else if (pathname === "/api/v1/jobs/31") {
                await route.fulfill({ json: job });
            } else if (pathname === "/api/v1/jobs/99") {
                await route.fulfill({ status: 404, json: {} });
            } else if (pathname === "/api/v1/jobs/application-updates") {
                await route.fulfill({ json: { items: [] } });
            } else {
                await route.fulfill({ json: { count: 0 } });
            }
        });
        await page.goto("/jobs");
        const card = page.getByRole("article", { name: job.title, exact: true });
        const closed = page.getByRole("article", { name: closedJob.title, exact: true });
        await expect(card.locator("img")).toBeVisible();
        await expect(closed.getByText("OW", { exact: true })).toBeVisible();
        await expect(page.getByRole("article", { name: ambiguous.title }).getByText("MS", { exact: true })).toBeVisible();
        await expect(page.getByRole("article", { name: noSource.title }).getByText("A", { exact: true })).toBeVisible();
        const blocked = page.getByRole("article", { name: noSource.title });
        await expect(blocked.getByText("Minimum CGPA 7.5/10 · No active backlogs")).toBeVisible();
        await expect(blocked.getByRole("status")).toHaveText("CGPA is missing.");
        await expect(blocked.getByRole("link", { name: "Apply", exact: true })).toHaveCount(0);
        expect([...iconRequests].sort()).toEqual([31, 32, 33].map(id => `/api/v1/jobs/${id}/company-icon`));
        await expect(card.locator(`time[datetime="${job.deadline}"]`)).toBeVisible();
        await expect(card.locator(`time[datetime="${job.publishedAt}"]`)).toBeVisible();
        await expect(card.getByText(job.requirements)).toBeVisible();
        await expect(card.getByRole("link", { name: "Apply" })).toHaveAttribute("href", "/jobs/31/application");
        await expect(closed.getByRole("status")).toContainText("Applied");
        await expect(closed.getByRole("status")).toContainText("Closed");
        await expect(closed.getByRole("link", { name: "Apply", exact: true })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);

        const content = page.getByRole("main");
        await content.press("End");
        await expect(page.getByRole("article", { name: noSource.title })).toBeInViewport();
        expect(await content.evaluate(element => element.scrollTop)).toBeGreaterThan(0);
        expect(await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight)).toBe(0);
        expect(await page.evaluate(() => window.scrollY)).toBe(0);

        const external = card.getByRole("link", { name: "https://example.invalid/role" });
        await expect(external).toHaveCount(0);
        await card.getByRole("button", { name: "Show more description" }).press("Enter");
        await expect(card.getByRole("button", { name: "Show less description" })).toBeFocused();
        await expect(external).toBeVisible();

        const search = page.getByRole("searchbox", { name: "Job title or company" });
        await search.fill("Missing");
        await search.press("Enter");
        await expect(page.getByText("No jobs match your search.")).toBeVisible();
        await search.fill("Orbit");
        await search.press("Enter");
        await expect(closed).toBeVisible();
        await expect(card).toHaveCount(0);
        await page.getByRole("button", { name: "Clear search" }).press("Enter");
        await expect(search).toBeFocused();
        await card.getByRole("link", { name: job.title }).press("Enter");
        await expect(page).toHaveURL(/\/jobs\/31$/);
        await expect(page.getByRole("heading", { name: job.title, level: 1 })).toBeFocused();
        await expect(external).toBeVisible();

        await page.goto("/jobs/99");
        await expect(page.getByRole("alert")).toHaveText("Job opportunity unavailable.");
        await expect(page.getByRole("article")).toHaveCount(0);
    });
}
