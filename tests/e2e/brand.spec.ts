import { expect, test } from "@playwright/test";

test("sign-in uses the header Campus lockup", async ({ page }) => {
  await page.route("http://localhost:3000/api/v1/**", (route) =>
    new URL(route.request().url()).pathname.endsWith("/maintenance/status")
      ? route.fulfill({contentType:"application/json",body:JSON.stringify({maintenanceMode:false,administratorAccess:false})})
      : route.fulfill({
      status: 401,
      contentType: "application/json",
      body: '{"error":{"message":"Sign in"}}',
    }),
  );
  await page.goto("/?page=signin");
  await expect(page.locator(".auth-brand")).toBeVisible();
  const header = page.locator(".brand");
  const signIn = page.locator(".auth-brand");
  expect(await header.locator("img").getAttribute("src")).toBe(
    await signIn.locator("img").getAttribute("src"),
  );
  await expect(signIn.locator(".brand-name")).toHaveText(
    (await header.locator(".brand-name").textContent())!,
  );
});

test("feedback and primary actions use Campus color roles", async ({
  page,
}) => {
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith("/me")
      ? {
          actor: {
            id: "student-1",
            email: "student@example.test",
            username_display: "student1",
            verificationStatus: "verified",
          },
        }
      : { csrfToken: "test" };
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.goto("/");
  const feedback = page.getByRole("button", { name: "Give feedback" });
  await expect(feedback).toBeVisible();
  expect(
    await feedback.evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("linear-gradient");
  await feedback.click();
  await expect(
    page.getByRole("dialog", { name: "Share feedback" }),
  ).toBeVisible();
  expect(
    await page
      .getByRole("button", { name: "Submit feedback" })
      .evaluate((el) => getComputedStyle(el).backgroundImage),
  ).toContain("linear-gradient");
});
