import { expect, test } from "@playwright/test";

test("public landing routes to existing forms and shares appearance", async ({
  page,
}) => {
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/me"))
      return route.fulfill({
        status: 401,
        json: { error: { message: "Sign in" } },
      });
    return route.fulfill({
      json: path.endsWith("/auth/csrf") ? { csrfToken: "test" } : {},
    });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Your campus. Your community. One place.",
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Marketplace" }),
  ).toBeVisible();
  await page.getByLabel("Platform theme").selectOption("dark");
  await page.getByRole("link", { name: "Get Started", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goBack();
  await expect(page.getByLabel("Platform theme")).toHaveValue("dark");
  await page.getByRole("link", { name: "Login", exact: true }).click();
  await expect(page.getByLabel("Email or username")).toBeVisible();
});

test("landing actions record distinct clicks and reuse visitor identity", async ({
  page,
}) => {
  const events: Record<string, string>[] = [];
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/landing/events")) {
      events.push(route.request().postDataJSON());
      return route.fulfill({ status: 204 });
    }
    if (path.endsWith("/me")) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { csrfToken: "test" } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Explore Campus" }).click();
  await page.getByRole("link", { name: "Learn more" }).click();
  await expect
    .poll(() => events.filter((e) => e.type === "click").length)
    .toBe(2);
  const first = events.find((e) => e.type === "visit")!;
  expect(events.filter((e) => e.type === "click").map((e) => e.button)).toEqual(
    ["explore", "learn_more"],
  );
  await page.reload();
  await expect(
    page.getByRole("heading", {
      name: "Your campus. Your community. One place.",
    }),
  ).toBeVisible();
  await expect.poll(() => events.length).toBeGreaterThanOrEqual(3);
  expect(
    events.every(
      (e) => e.visitorId === first.visitorId && e.visitId === first.visitId,
    ),
  ).toBe(true);
});

test("analytics failure does not block account creation on a small screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/landing/events")) return route.abort();
    if (path.endsWith("/me")) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { csrfToken: "test" } });
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      name: "Your campus. Your community. One place.",
    }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Get Started", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Create your account" }),
  ).toBeVisible();
});

test("registration and email confirmation use the existing account flow", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path.endsWith("/me")) return route.fulfill({ status: 401, json: {} });
    if (path.endsWith("/auth/register"))
      return route.fulfill({ json: { message: "Check your email" } });
    if (path.endsWith("/auth/email/verify"))
      return route.fulfill({ json: { message: "Verified" } });
    return route.fulfill({ json: { csrfToken: "test" } });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Get Started", exact: true }).click();
  await page.getByLabel("Email", { exact: true }).fill("student@example.test");
  await page.getByLabel("Username", { exact: true }).fill("student1");
  await page
    .locator("#register-form input[name=password]")
    .fill("ValidPass123");
  await page
    .locator("#register-form")
    .getByRole("button", { name: "Create account" })
    .click();
  await expect(page.getByLabel("Email or username")).toBeVisible();
  await page.goto("/?verify=example-token");
  await expect(page.getByLabel("Email or username")).toBeVisible();
  expect(calls.some((path) => path.endsWith("/auth/email/verify"))).toBe(true);
});
