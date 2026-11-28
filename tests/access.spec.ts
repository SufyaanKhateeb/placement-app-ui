import { expect, test } from "@playwright/test";

test("Roles and access shows the first-admin grant without assignment controls", async ({ page }) => {
    const account = { type: "admin", id: 7, name: "First Admin", email: "first@example.invalid", admin: true };
    const roles = [
        { id: 1, key: "member", name: "Member", builtin: true, permissions: [], approvalEligible: false },
        { id: 2, key: "super-admin", name: "Super Admin", builtin: true, bootstrapOnly: true,
            permissions: ["roles.manage", "students.sync"], approvalEligible: false },
    ];
    await page.route("**/api/v1/**", route => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/users/me")) {
            return route.fulfill({ json: { ...account, firstName: "First", lastName: "Admin", role: "admin",
                permissions: ["roles.manage"], verified: true } });
        }
        if (path.endsWith("/admin/access")) {
            return route.fulfill({ json: { roles, permissions: [
                { key: "students.sync", label: "Run student data sync", reserved: true, approvalSafe: false },
            ], legacyKeys: [] } });
        }
        if (path.endsWith("/accounts")) return route.fulfill({ json: [account] });
        if (path.endsWith("/accounts/admin/7/roles")) {
            return route.fulfill({ json: [{ roleId: 2, name: "Super Admin", active: true, revoked: false }] });
        }
        if (path.endsWith("/audit")) {
            return route.fulfill({ json: [{
                id: 1, occurredAt: "2026-11-29T12:00:00Z", actorType: null, actorName: null, actorId: null,
                action: "role.super_admin_bootstrapped", detail: { accountType: "admin", accountId: 7, roleId: 2 },
            }] });
        }
        return route.fulfill({ json: {} });
    });

    await page.goto("/admin/access");
    const catalog = page.getByRole("region", { name: "Roles", exact: true });
    await expect(catalog.getByText("First admin", { exact: true })).toBeVisible();
    await expect(catalog.getByText("roles.manage, Run student data sync")).toBeVisible();
    await expect(page.getByText("Granted Super Admin during first-admin setup")).toBeVisible();

    await page.getByRole("textbox", { name: "Find by name or email" }).fill("First");
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await page.getByRole("combobox", { name: "Account" }).click();
    await page.getByRole("option", { name: /First Admin/ }).click();
    await expect(page.getByText("First-admin setup", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Revoke Super Admin/ })).toHaveCount(0);
    await page.getByRole("combobox", { name: "Assign a role" }).click();
    await expect(page.getByRole("option", { name: "Member" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Super Admin" })).toHaveCount(0);
});
