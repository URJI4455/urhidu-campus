import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const business = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "campus-barber",
  name: "Campus Barber",
  category: "barbershop",
  location: "Main campus",
  hours: "09:00–18:00",
  contact: "0911",
  published: true,
  directory_visible: true,
  image_media_id: "image-1",
  booking_slots: ["09:00", "09:30"],
  prices: [{ id: "price", name: "Haircut", hundredths: 10000 }],
};
const order = {
  id: "22222222-2222-4222-8222-222222222222",
  order_reference: "CS-123456",
  business_snapshot: business,
  student_snapshot: { fullName: "Test Student" },
  created_at: "2027-01-01T10:00:00Z",
  form_details: {
    category: "barbershop",
    appointmentDate: "2027-02-01",
    appointmentTime: "09:00",
  },
  pricing_snapshot: { campusFee: 1000, barberAdvance: 2000, total: 3000 },
  payment_status: "pending",
  fulfillment_status: "submitted",
};

async function mockApi(page: any, admin = false) {
  await page.route("http://localhost:3000/api/v1/**", async (route: any) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    let body: any = {};
    if (path.startsWith("/services/business-image/"))
      return route.fulfill({
        contentType: "image/png",
        headers: {
          "access-control-allow-origin": "http://127.0.0.1:5173",
          "access-control-allow-credentials": "true",
        },
        body: await readFile("apps/web/public/campus-mark.png"),
      });
    if (path === "/maintenance/status")
      body = { maintenanceMode: false, administratorAccess: false };
    else if (path === "/auth/csrf") body = { csrfToken: "test" };
    else if (path === "/me")
      body = {
        actor: {
          id: "student",
          username_display: "student",
          email: "student@example.test",
          verificationStatus: "verified",
          ...(admin
            ? { role: "Founder", mfa_enabled: true, mfa_verified: true }
            : {}),
        },
      };
    else if (path === "/admin/platform-settings") body = { settings: [] };
    else if (path === "/admin/overview") body = { metrics: {} };
    else if (path === "/services/barbershop") body = { businesses: [business] };
    else if (path === "/services/business/campus-barber") body = { business };
    else if (path === "/admin/services")
      body = { businesses: [business], orders: [order], settlements: [] };
    else if (path === "/services/order-context")
      body = {
        business,
        student: { fullName: "Test Student", phone: "0911", campus: "Main" },
      };
    else if (path === "/services/available-slots") body = { slots: ["09:30"] };
    else if (path.startsWith("/admin/services/orders/"))
      body = { order: { ...order, payment_status: "verified" } };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
}

test("barber checkout loads available times for the selected date", async ({
  page,
}) => {
  await mockApi(page);
  await page.goto("/?page=service-order&business=" + business.id);
  await expect(
    page.getByText("Campus Barber", { exact: true }).first(),
  ).toBeVisible();
  await page.getByLabel("Appointment date").fill("2027-02-01");
  await expect(
    page.getByLabel("Available time").locator("option[value='09:30']"),
  ).toHaveCount(1);
});

test("admin can open appointment details and update payment", async ({
  page,
}) => {
  await mockApi(page, true);
  await page.goto("/?page=admin#service-management");
  await page.getByRole("button", { name: "Appointments", exact: true }).click();
  await page.getByRole("button", { name: "View details" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("CS-123456").first()).toBeVisible();
  await dialog.getByLabel("Payment status").selectOption("verified");
  await dialog.getByRole("button", { name: "Save status" }).click();
  await expect(dialog).toHaveCount(0);
});

test("admin navigation retains the selected section on refresh and back", async ({
  page,
}) => {
  await mockApi(page, true);
  await page.goto("/?page=admin#service-management");
  const nav = page.getByRole("navigation", {
    name: "Administrator navigation",
  });
  await nav.getByRole("link", { name: "Platform Settings" }).click();
  await expect(page).toHaveURL(/section=platform-settings/);
  await expect(
    nav.getByRole("link", { name: "Platform Settings" }),
  ).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(
    nav.getByRole("link", { name: "Platform Settings" }),
  ).toHaveAttribute("aria-current", "page");
  await page.goBack();
  await expect(
    nav.getByRole("link", { name: "Service Management" }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Businesses", exact: true }).click();
  await expect(
    nav.getByRole("link", { name: "Service Management" }),
  ).toHaveAttribute("aria-current", "page");
});

test("business photos load in directory and profile", async ({ page }) => {
  await mockApi(page);
  await page.goto("/?page=barbershop");
  await expect(
    page.locator(".provider-card-art .business-photo"),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator(".provider-card-art .business-photo")
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "View profile" }).click();
  await expect(
    page.locator(".provider-profile-hero .business-photo"),
  ).toBeVisible();
});

test("admin can download a PDF receipt", async ({ page }) => {
  await mockApi(page, true);
  await page.goto("/?page=admin&section=service-management");
  await page.getByRole("button", { name: "Appointments", exact: true }).click();
  await page.getByRole("button", { name: "View details" }).click();
  const event = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PDF receipt" }).click();
  const download = await event;
  expect(download.suggestedFilename()).toMatch(/\.pdf$/);
});
