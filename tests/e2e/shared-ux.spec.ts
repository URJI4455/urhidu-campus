import { expect, test } from "@playwright/test";

test("sign in shows delayed messages and preserves the form after failure", async ({
  page,
}) => {
  await page.clock.install();
  let release = () => {};
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requests = 0;
  await page.route("http://localhost:3000/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/login")) {
      requests++;
      await pending;
      return route.fulfill({
        status: 401,
        json: {
          error: { code: "LOGIN_FAILED", message: "Incorrect credentials." },
        },
      });
    }
    if (path.endsWith("/me")) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { csrfToken: "test" } });
  });
  await page.goto("/?page=signin");
  await page.getByLabel("Email or username").fill("student");
  await page.locator("#login-form input[name=password]").fill("ValidPass123");
  await page
    .locator("#login-form")
    .getByRole("button", { name: "Sign in" })
    .click();
  await expect(
    page.getByRole("button", { name: "Signing you in..." }),
  ).toBeDisabled();
  await expect.poll(() => requests).toBe(1);
  await page.clock.fastForward(3000);
  await expect(
    page.getByRole("button", { name: "Connecting securely..." }),
  ).toBeDisabled();
  await page.clock.fastForward(5000);
  await expect(
    page.getByRole("button", {
      name: "This is taking longer than usual. Please wait...",
    }),
  ).toBeDisabled();
  release();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await expect(page.getByLabel("Email or username")).toHaveValue("student");
  await expect(page.locator("#login-form input[name=password]")).toHaveValue(
    "ValidPass123",
  );
  await expect(
    page.locator("#login-form").getByRole("button", { name: "Sign in" }),
  ).toBeEnabled();
  await page.clock.fastForward(10000);
  await expect(
    page.getByText("Connecting securely...", { exact: true }),
  ).toHaveCount(0);
  expect(requests).toBe(1);
});

test("registration maps a duplicate username to its field", async ({
  page,
}) => {
  await page.route("http://localhost:3000/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/register"))
      return route.fulfill({
        status: 409,
        json: {
          error: {
            code: "USERNAME_RESERVED",
            message: "That username is not available.",
          },
        },
      });
    if (path.endsWith("/me")) return route.fulfill({ status: 401, json: {} });
    return route.fulfill({ json: { csrfToken: "test" } });
  });
  await page.goto("/?page=register");
  await page.getByLabel("Email", { exact: true }).fill("student@example.test");
  await page.getByLabel("Username", { exact: true }).fill("student");
  await page
    .locator("#register-form input[name=password]")
    .fill("ValidPass123");
  await page
    .locator("#register-form")
    .getByRole("button", { name: "Create account" })
    .click();
  await expect(page.getByLabel("Username", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "student@example.test",
  );
});
