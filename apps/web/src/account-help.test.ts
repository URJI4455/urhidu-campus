// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import {
  accountNavigation,
  organizeAccountNavigation,
} from "./account-navigation";
import { helpCategories, helpCenterView } from "./help-center";

function fixture() {
  const root = document.createElement("div");
  root.innerHTML = `<main id="main"><section class="panel"><h2>Restrictions & appeals</h2><form id="student-appeal-form"></form></section>
    <div data-install-slot="account">Install Campus</div>
    <div class="account-grid"><section class="panel"><h2>Student verification</h2><form id="verification-form"></form></section>
    <section class="panel"><h2>Profile</h2><form id="profile-form"><label><input name="username"/></label><label><textarea name="bio"></textarea></label></form>
    <hr/><h3>Notification email settings</h3><form id="notification-preferences"></form>
    <hr/><h3>Change password</h3><form id="change-password"></form>
    <hr/><h3>Active sessions</h3><button id="revoke-other-sessions"></button>
    <hr/><button data-page="my-activity">My activity</button><button data-page="notifications">Notifications</button><button data-page="delete-account">Delete</button></section></div></main>`;
  return root;
}

describe("account navigation", () => {
  it("offers unique destinations and opens existing sections", () => {
    const root = fixture();
    const section = vi.fn();
    const page = vi.fn();
    organizeAccountNavigation(root, null, section, page);
    const rows = [
      ...root.querySelectorAll<HTMLAnchorElement>(".account-nav-row"),
    ];
    expect(new Set(rows.map((row) => row.getAttribute("href"))).size).toBe(
      rows.length,
    );
    rows.find((row) => row.textContent?.includes("Help Center"))!.click();
    expect(page).toHaveBeenCalledWith("help");
    rows
      .find((row) => row.textContent?.includes("Verification status"))!
      .click();
    expect(section).toHaveBeenCalledWith("verification");
    expect(accountNavigation()).not.toContain("Contact Support");
    expect(rows.at(-1)?.textContent).toContain("Sign out");
  });

  it("runs the sign out action from the final account row", () => {
    const root = fixture();
    const signOut = vi.fn();
    organizeAccountNavigation(root, null, vi.fn(), vi.fn(), undefined, signOut);
    root.querySelector<HTMLElement>("[data-account-signout]")!.click();
    expect(signOut).toHaveBeenCalledOnce();
  });

  it.each([
    ["profile", "#profile-form"],
    ["username", "#profile-form"],
    ["verification", "#verification-form"],
    ["password", "#change-password"],
    ["sessions", "#revoke-other-sessions"],
    ["notifications", "#notification-preferences"],
    ["restrictions", "#student-appeal-form"],
    ["installation", '[data-install-slot="account"]'],
  ])("preserves the %s destination", (id, selector) => {
    const root = fixture();
    organizeAccountNavigation(root, id, vi.fn(), vi.fn());
    expect(root.querySelector(selector)).not.toBeNull();
    expect(root.querySelector(".account-back")).not.toBeNull();
  });
});

describe("Help Center", () => {
  it("renders every category with expandable entries and the free-use FAQ first", () => {
    expect(helpCategories).toHaveLength(8);
    for (const category of helpCategories) {
      const host = document.createElement("div");
      host.innerHTML = helpCenterView(category.id);
      expect(host.querySelectorAll("[data-help-category]")).toHaveLength(8);
      const details = [...host.querySelectorAll("details")];
      expect(details.length).toBeGreaterThan(0);
      for (const item of details) {
        expect(item.querySelector("summary")?.textContent).toBeTruthy();
        item.open = true;
        expect(item.open).toBe(true);
        item.open = false;
        expect(item.open).toBe(false);
      }
      if (category.id === "general")
        expect(details[0].querySelector("summary")?.textContent).toBe(
          "Is using and listing on Campus free?",
        );
    }
  });
});
