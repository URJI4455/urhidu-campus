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
