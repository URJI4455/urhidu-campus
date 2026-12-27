// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { maintenancePage } from "./MaintenancePage";

describe("Campus announcement presentation", () => {
  it("renders the approved announcement and Telegram link", () => {
    const page = document.createElement("div");
    page.innerHTML = maintenancePage();
    expect(page.querySelector("h1")?.textContent).toBe(
      "Something Bigger Is Coming to Campus!",
    );
    expect(page.querySelector(".maintenance-status")?.textContent).toBe(
      "MAJOR UPDATES IN PROGRESS",
    );
    expect(page.querySelectorAll(".maintenance-details li")).toHaveLength(3);
    const link = page.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://t.me/campus_urh");
    expect(link?.textContent?.trim()).toBe("Follow updates on Telegram");
    expect(
      page.querySelector(".maintenance-admin-link")?.getAttribute("href"),
    ).toBe("/?page=admin-login");
  });
});
