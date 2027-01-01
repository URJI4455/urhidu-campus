// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { bindPaymentMethod, paymentMethodField } from "./payment-method";

describe("payment method", () => {
  it("updates the account and copies only the selected number", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    document.body.innerHTML = `<form>${paymentMethodField()}</form>`;
    const form = document.querySelector("form")!;
    bindPaymentMethod(form);
    const select = form.querySelector("select")!;
    const account = form.querySelector<HTMLElement>(".payment-account")!;
    const number = form.querySelector(".payment-number")!;
    expect(select.required).toBe(true);
    expect(account.hidden).toBe(true);
    for (const method of ["cbe", "telebirr", "kaafi", "coopay", "cbebirr"]) {
      select.value = method;
      select.dispatchEvent(new Event("change"));
      expect(account.hidden).toBe(false);
      expect(number.textContent).toBe(method === "cbe" ? "1000313859103" : "0989954455");
      expect(form.querySelector<HTMLElement>(".payment-bank")!.hidden).toBe(method !== "cbe");
    }
    form.querySelector("button")!.click();
    await vi.waitFor(() => expect(form.querySelector('[role="status"]')?.textContent).toBe("Account number copied!"));
    expect(writeText).toHaveBeenCalledWith("0989954455");
    select.value = "";
    select.dispatchEvent(new Event("change"));
    expect(account.hidden).toBe(true);
    expect(number.textContent).toBe("");
  });
});
