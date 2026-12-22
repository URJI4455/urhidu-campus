// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mapError, RequestTimeoutError } from "./errors";
import { notify, confirmDialog } from "./feedback";
import { runAction, signInStages } from "./async-action";
import { bindValidation, showFormError } from "./validation";
import { api } from "../../api";

beforeEach(() => {
  vi.useFakeTimers();
  document.body.innerHTML = "";
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("shared loading", () => {
  it("advances only while pending, prevents repeats and cleans up", async () => {
    const button = document.createElement("button");
    button.textContent = "Sign in";
    document.body.append(button);
    let finish!: () => void;
    const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const action = runAction(
      button,
      { label: "Signing you in...", stages: signInStages },
      task,
    );
    expect(button.disabled).toBe(true);
    expect(button.textContent).toBe("Signing you in...");
    await runAction(button, { label: "Signing you in..." }, task);
    expect(task).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(3000);
    expect(button.textContent).toBe("Connecting securely...");
    vi.advanceTimersByTime(5000);
    expect(button.textContent).toBe(
      "This is taking longer than usual. Please wait...",
    );
    finish();
    await action;
    expect(button.disabled).toBe(false);
    expect(button.textContent).toBe("Sign in");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("cleans up fast and failed actions", async () => {
    const button = document.createElement("button");
    button.textContent = "Save";
    await runAction(
      button,
      { label: "Saving...", stages: signInStages },
      async () => 1,
    );
    await expect(
      runAction(
        button,
        { label: "Saving...", stages: signInStages },
        async () => {
          throw Error("Failed");
        },
      ),
    ).rejects.toThrow("Failed");
    expect(button.textContent).toBe("Save");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("reports a timeout and network failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal?.addEventListener("abort", () =>
              reject(new DOMException("Aborted", "AbortError")),
            );
          }),
      ),
    );
    const request = api("/example", { timeoutMs: 100 });
    const result = expect(request).rejects.toBeInstanceOf(RequestTimeoutError);
    await vi.advanceTimersByTimeAsync(100);
    await result;
    expect(mapError(new TypeError("Failed to fetch")).message).toContain(
      "connection",
    );
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("shared feedback and validation", () => {
  it("announces and dismisses each notification", () => {
    for (const kind of ["success", "error", "warning", "info"] as const) {
      notify("Message", kind);
      expect(
        document.querySelector('[role="status"],[role="alert"]'),
      ).toBeTruthy();
      document
        .querySelector<HTMLButtonElement>(
          '[aria-label="Dismiss notification"]',
        )!
        .click();
    }
    expect(document.querySelector(".ux-notifications")).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("associates field errors and preserves entered values", () => {
    document.body.innerHTML =
      '<form><input name="email" type="email" required><input name="username" value="student"></form>';
    const form = document.querySelector("form")!;
    bindValidation(form);
    form.dispatchEvent(new Event("submit", { cancelable: true }));
    const email = form.elements.namedItem("email") as HTMLInputElement;
    expect(email.getAttribute("aria-invalid")).toBe("true");
    expect(email.getAttribute("aria-describedby")).toBeTruthy();
    expect(
      (form.elements.namedItem("username") as HTMLInputElement).value,
    ).toBe("student");
    showFormError(form, { code: "USERNAME_RESERVED", message: "Unavailable" });
    expect(
      (form.elements.namedItem("username") as HTMLInputElement).getAttribute(
        "aria-invalid",
      ),
    ).toBe("true");
  });
  it("maps useful API errors", () => {
    expect(
      mapError({ code: "ACCOUNT_EXISTS", message: "Already used" }).message,
    ).toContain("already in use");
    expect(mapError({ code: "TOKEN_INVALID" }).message).toContain("expired");
    expect(
      mapError({ status: 500, message: "Internal error" }).message,
    ).toContain("try again");
  });
  it("returns the result of a confirmation dialog", async () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close = function (value = "") {
      this.returnValue = value;
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
    const result = confirmDialog("Delete", "Delete this item?", true);
    document
      .querySelector<HTMLButtonElement>("dialog button[type=submit]")!
      .click();
    expect(await result).toBe(true);
    expect(document.querySelector("dialog")).toBeNull();
  });
});
