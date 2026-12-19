// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { bindPasswordVisibility } from "./password-visibility";

describe("password visibility controls", () => {
  it("toggles each field independently without submitting the form", () => {
    document.body.innerHTML =
      '<form><label>Current password<input type="password" required /></label><label>New password<input type="password" minlength="8" /></label></form>';
    const form = document.querySelector("form")!;
    let submissions = 0;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      submissions++;
    });
    bindPasswordVisibility(form);
    const fields = form.querySelectorAll("input");
    const buttons = form.querySelectorAll("button");
    expect(Array.from(fields, (field) => field.type)).toEqual([
      "password",
      "password",
    ]);
    buttons[0].click();
    expect(fields[0].type).toBe("text");
    expect(fields[1].type).toBe("password");
    expect(buttons[0].getAttribute("aria-label")).toBe("Hide password");
    buttons[0].click();
    expect(fields[0].type).toBe("password");
    expect(fields[1].minLength).toBe(8);
    expect(submissions).toBe(0);
  });
});
