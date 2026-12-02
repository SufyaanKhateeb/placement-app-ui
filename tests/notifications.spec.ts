import { expect, test } from "@playwright/test";
import type { Notification } from "../src/routes/notifications/api";

const first = "2026-12-02T14:00:00Z";
const second = "2026-12-02T13:00:00Z";
const studentJob: Notification = {
    id: 22, kind: "job_delivered", title: "Placement internship", href: "/jobs/45",
    readAt: null, occurredAt: first,
};
const adminReview: Notification = {
    id: 22, kind: "form_submitted", title: "Placement enrolment", href: "/admin/submissions/13",
    readAt: null, occurredAt: first,
};
const definition = { title: adminReview.title, fields: [{ id: "answer", label: "Answer", type: "text" }] };

test("the unread count fits inside its navigation link at narrow and desktop widths", async ({ page }) => {
    await page.route("**/api/v1/**", async route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/notifications/unread")) {
            await route.fulfill({ json: { count: 120 } });
        } else if (path.endsWith("/renewals") || path.endsWith("/users/me")) {
            await route.fulfill({ json: {
                id: 8, firstName: "Test", lastName: "User", email: "fixture@example.invalid", verified: true,
                role: "user",
            } });
        } else {
            await route.fulfill({ status: 404, json: {} });
        }
    });
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto("/");
    await expect(page.getByRole("banner").getByRole("link", { name: "Placement App" })).toBeVisible();
    for (const width of [320, 1440]) {
        await page.setViewportSize({ width, height: 844 });
        const link = page.getByRole("link", { name: "Notifications, 120 unread" });
        const count = link.getByText("99+", { exact: true });
        await expect(count).toBeVisible();
        const linkBox = (await link.boundingBox())!;
        const badgeBox = (await count.boundingBox())!;
        expect(badgeBox.x).toBeGreaterThan(linkBox.x);
        expect(badgeBox.x + badgeBox.width).toBeLessThan(linkBox.x + linkBox.width);
        expect(badgeBox.y + badgeBox.height / 2).toBeCloseTo(linkBox.y + linkBox.height / 2);
        expect(linkBox.x + linkBox.width).toBeLessThan(width);
    }
});

for (const width of [1440, 390]) {
    for (const role of ["user", "admin"] as const) {
        test(`${role} can read and follow notifications by keyboard at ${width}px`, async ({ page }) => {
            const item = { ...(role === "user" ? studentJob : adminReview) };
            const older = { ...item, id: 20, title: "Earlier notification", occurredAt: second, readAt: second };
            let access = true;
            let markRequests = 0;
            await page.setViewportSize({ width, height: 844 });
            await page.route("**/api/v1/**", async route => {
                const url = new URL(route.request().url());
                const path = url.pathname.slice("/api/v1".length);
                if (path.endsWith("/renewals") || path === "/users/me") {
                    await route.fulfill({ json: {
                        id: 8, firstName: "Test", lastName: "User", email: "fixture@example.invalid", verified: true,
                        role, permissions: role === "admin" ? ["submissions.review"] : [],
                    } });
                } else if (path === "/notifications/unread") {
                    await route.fulfill({ json: { count: access && item.readAt === null ? 1 : 0 } });
                } else if (path === "/notifications") {
                    await route.fulfill({ json: !access ? { items: [] } : url.searchParams.has("before")
                        ? { items: [older] } : { items: [item], nextBefore: item.id } });
                } else if (path === "/notifications/22/read" && route.request().method() === "PATCH") {
                    markRequests++;
                    item.readAt = first;
                    await route.fulfill({ status: 204 });
                } else if (path === item.href && role === "user") {
                    await route.fulfill(access ? { json: {
                        id: 45, kind: "job", company: "Placement company", title: item.title,
                        description: "Internship details", requirements: "", contact: "", location: "",
                        applicationInstructions: "", acceptsApplications: true,
                    } } : { status: 404, json: { error: "Job opportunity unavailable." } });
                } else if (path === item.href) {
                    await route.fulfill(access ? { json: {
                        id: 13, revision: 1, version: 1, status: "submitted", definition, values: { answer: "Student answer" },
                        submittedAt: first, userName: "Test student", userEmail: "student@example.invalid",
                    } } : { status: 403, json: { error: "Insufficient permissions." } });
                } else {
                    await route.fulfill({ status: 404, json: {} });
                }
            });

            await page.goto("/");
            await page.getByRole("link", { name: "Notifications, 1 unread" }).press("Enter");
            await expect(page.getByRole("heading", { name: "Notifications" })).toBeFocused();
            const main = page.getByRole("main");
            await expect(main.getByText("Unread", { exact: true })).toBeVisible();
            await main.getByRole("button", { name: "Load more notifications" }).press("Enter");
            await expect(main.getByRole("listitem")).toHaveCount(2);
            await expect(main.locator("li time").first()).toHaveAttribute("datetime", first);
            await expect(main.locator("li time").last()).toHaveAttribute("datetime", second);
            await main.getByRole("button", { name: "Mark as read: " + item.title }).press("Enter");
            await expect(main.getByRole("button", { name: "Read: " + item.title })).toBeFocused();
            await expect(page.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
            expect(markRequests).toBe(1);
            await page.reload();
            await expect(main.getByText("Unread", { exact: true })).toHaveCount(0);
            const link = main.getByRole("link", { name: item.title });
            await expect(link).toHaveAttribute("href", item.href);
            await link.press("Enter");
            await expect(page).toHaveURL(new RegExp(item.href + "$"));
            await expect(main.getByText(role === "user" ? "Internship details" : "Student answer")).toBeVisible();

            access = false;
            await page.getByRole("link", { name: "Notifications", exact: true }).press("Enter");
            await expect(main.getByText("No notifications yet")).toBeVisible();
            await expect(main.getByText(item.title)).toHaveCount(0);
            await page.goBack();
            await expect(main.getByRole("alert")).toContainText(role === "user" ? "Job opportunity unavailable." : "Insufficient permissions.");
            await expect(main.getByText(item.title)).toHaveCount(0);
        });
    }
}
