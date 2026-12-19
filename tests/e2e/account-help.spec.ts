import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
]) {
  test(`account and help navigation at ${viewport.width}px`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.route("http://localhost:3000/api/v1/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      const body = path.endsWith("/me")
        ? {
            actor: {
              id: "student-1",
              email: "student@example.test",
              username_display: "student1",
              verificationStatus: "verified",
              bio: "",
            },
          }
        : path.endsWith("/me/verification")
          ? { applications: [] }
          : path.endsWith("/me/sessions")
            ? { sessions: [] }
            : path.endsWith("/me/notification-preferences")
              ? { preferences: {} }
              : path.endsWith("/me/restrictions")
                ? { restrictions: [], appealTargets: [] }
                : { csrfToken: "test" };
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(body),
      });
    });
    await page.goto("/?page=account");
    await expect(
      page.getByRole("navigation", { name: "Account navigation" }),
    ).toBeVisible();
    await page.getByRole("link", { name: /Help Center/ }).click();
    await expect(
      page.getByRole("heading", { name: "Help Center" }),
    ).toBeVisible();
    const free = page.getByText("Is using and listing on Campus Share free?", {
      exact: true,
    });
    await free.click();
    await expect(
      page.getByText(/Campus Share has no registration/),
    ).toBeVisible();
    await free.click();
    await expect(
      page.getByText(/Campus Share has no registration/),
    ).toBeHidden();
    await page.getByRole("link", { name: "Marketplace" }).click();
    await page
      .getByText("Publishing a For Sale listing", { exact: true })
      .click();
    await expect(page.getByText(/Enter a price in ETB/)).toBeVisible();
    await page.getByRole("button", { name: /Back to Account/ }).click();
    await page.getByRole("link", { name: /Profile/ }).click();
    await expect(page.locator("#profile-form")).toBeVisible();
    await page.getByRole("button", { name: /Back to Account/ }).click();
    await page.getByRole("link", { name: /Verification status/ }).click();
    await expect(
      page.getByText(/Your student account is verified/),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
