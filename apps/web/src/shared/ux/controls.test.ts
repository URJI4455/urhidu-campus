// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { mountSmartControls } from "./controls";

afterEach(() => {
  document.body.replaceChildren();
});

describe("custom form controls", () => {
  it("updates the original select and emits a change event", () => {
    const root = document.createElement("form");
    root.innerHTML =
      '<label>Campus<select name="campus"><option value="">All campuses</option><option value="main">Main campus</option></select></label>';
    document.body.append(root);
    mountSmartControls(root);
    const select = root.querySelector<HTMLSelectElement>("select")!;
    const changed = vi.fn();
    select.addEventListener("change", changed);

    root.querySelector<HTMLButtonElement>(".ui-select-trigger")!.click();
    root
      .querySelector<HTMLButtonElement>(
        '[role="option"][aria-selected="false"]',
      )!
      .click();

    expect(select.value).toBe("main");
    expect(changed).toHaveBeenCalledTimes(1);
    expect(root.querySelector(".ui-select-value")?.textContent).toBe(
      "Main campus",
    );
  });

  it("chooses a calendar date and updates the native form value", () => {
    const root = document.createElement("form");
    root.innerHTML =
      '<label>Event date<input type="date" name="eventDate" value="2026-10-16"></label>';
    document.body.append(root);
    mountSmartControls(root);
    const input = root.querySelector<HTMLInputElement>("input")!;
    const changed = vi.fn();
    input.addEventListener("change", changed);

    root.querySelector<HTMLButtonElement>(".ui-date-trigger")!.click();
    root.querySelector<HTMLButtonElement>('[data-date="2026-10-18"]')!.click();

    expect(input.value).toBe("2026-10-18");
    expect(changed).toHaveBeenCalledTimes(1);
    expect(root.querySelector(".ui-date-trigger")?.textContent).toContain(
      "Oct 18, 2026",
    );
  });

  it("shows selected upload names and sizes", () => {
    const root = document.createElement("form");
    root.innerHTML =
      '<label>Photo<input type="file" name="photo" accept="image/*"></label>';
    document.body.append(root);
    mountSmartControls(root);
    const input = root.querySelector<HTMLInputElement>("input")!;
    Object.defineProperty(input, "files", {
      configurable: true,
      value: [new File(["image"], "campus-photo.png", { type: "image/png" })],
    });
    input.dispatchEvent(new Event("change", { bubbles: true }));

    expect(root.querySelector(".ui-file-item")?.textContent).toContain(
      "campus-photo.png",
    );
    expect(root.querySelector(".ui-file-item")?.textContent).toContain("1 KB");
  });
});
