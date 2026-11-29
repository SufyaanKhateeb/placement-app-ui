import { expect, test } from "@playwright/test";

test("Roles and access shows the first-admin grant without assignment controls", async ({ page }) => {
    const account = { type: "admin", id: 7, name: "First Admin", email: "first@example.invalid", admin: true };
    const member = { type: "user", id: 8, name: "Sample Member", email: `${"long-address".repeat(12)}@example.invalid`, admin: false };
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
        if (path.endsWith("/accounts")) return route.fulfill({ json: [account, member] });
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
    const accountSelect = page.getByRole("combobox", { name: "Account" });
    const menu = page.getByRole("listbox").filter({ has: page.getByRole("option", { name: /Sample Member/ }) });
    for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await accountSelect.press("Enter");
        await expect(menu).toBeVisible();
        await expect.poll(async () => {
            const trigger = await accountSelect.boundingBox();
            const popup = await menu.boundingBox();
            if (!trigger || !popup) return false;
            return Math.abs(trigger.width - popup.width) <= 1 && Math.abs(trigger.x - popup.x) <= 1;
        }).toBe(true);
        expect(await menu.evaluate(element => element.scrollWidth - element.clientWidth)).toBe(0);
        await page.keyboard.press("Escape");
        await expect(accountSelect).toBeFocused();
    }
    await accountSelect.click();
    await page.getByRole("option", { name: /First Admin/ }).click();
    await expect(page.getByText("First-admin setup", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Revoke Super Admin/ })).toHaveCount(0);
    await page.getByRole("combobox", { name: "Assign a role" }).click();
    await expect(page.getByRole("option", { name: "Member" })).toBeVisible();
    await expect(page.getByRole("option", { name: "Super Admin" })).toHaveCount(0);
});
