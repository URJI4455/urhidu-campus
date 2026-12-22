import { mapError } from "./errors";

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}
export function clearFormErrors(form: HTMLFormElement) {
  form.querySelectorAll("[data-ux-error]").forEach((el) => el.remove());
  form.querySelectorAll<HTMLElement>("[data-ux-invalid]").forEach((el) => {
    el.removeAttribute("aria-invalid");
    const ids = (el.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter((id) => id && !id.startsWith("ux-field-"));
    if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
    else el.removeAttribute("aria-describedby");
    delete el.dataset.uxInvalid;
  });
}
let fieldId = 0;
export function showFormError(form: HTMLFormElement, error: unknown) {
  clearFormErrors(form);
  const info = mapError(error);
  let first: HTMLElement | undefined;
  const controls = Array.from(
    form.querySelectorAll<HTMLElement>(
      "input[name],select[name],textarea[name]",
    ),
  );
  for (const field of info.fields) {
    const control = controls.find(
      (el) => normalize(el.getAttribute("name") ?? "") === normalize(field),
    );
    if (!control) continue;
    const message = document.createElement("span");
    message.id = "ux-field-" + ++fieldId;
    message.dataset.uxError = "";
    message.className = "ux-field-error";
    message.textContent = "Please check this field.";
    control.setAttribute("aria-invalid", "true");
    control.dataset.uxInvalid = "";
    control.setAttribute(
      "aria-describedby",
      [control.getAttribute("aria-describedby"), message.id]
        .filter(Boolean)
        .join(" "),
    );
    (control.closest("label") ?? control).insertAdjacentElement(
      "afterend",
      message,
    );
    first ??= control;
  }
  const summary = document.createElement("p");
  summary.dataset.uxError = "";
  summary.className = "ux-form-error";
  summary.setAttribute("role", "alert");
  summary.textContent = info.message;
  form.prepend(summary);
  first?.focus();
}
export function bindValidation(form: HTMLFormElement) {
  form.noValidate = true;
  const validate = (event: Event) => {
    const invalid = Array.from(form.elements).filter(
      (el): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
        (el instanceof HTMLInputElement ||
          el instanceof HTMLSelectElement ||
          el instanceof HTMLTextAreaElement) &&
        !el.validity.valid,
    );
    if (!invalid.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showFormError(form, {
      message: fieldMessage(invalid[0]),
      fields: invalid.map((el) => el.name),
    });
    for (const el of invalid) {
      const id = (el.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .find((value) => value.startsWith("ux-field-"));
      const message = id ? document.getElementById(id) : null;
      if (message?.classList.contains("ux-field-error"))
        message.textContent = fieldMessage(el);
    }
  };
  const clear = (event: Event) => {
    const target = event.target;
    if (
      target instanceof HTMLElement &&
      target.hasAttribute("data-ux-invalid")
    ) {
      const ids = (target.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((id) => id.startsWith("ux-field-"));
      ids.forEach((id) => document.getElementById(id)?.remove());
      target.removeAttribute("aria-invalid");
      delete target.dataset.uxInvalid;
      const remaining = (target.getAttribute("aria-describedby") ?? "")
        .split(" ")
        .filter((id) => id && !ids.includes(id));
      if (remaining.length)
        target.setAttribute("aria-describedby", remaining.join(" "));
      else target.removeAttribute("aria-describedby");
    }
    form.querySelector(".ux-form-error")?.remove();
  };
  form.addEventListener("input", clear);
  form.addEventListener("change", clear);
  form.addEventListener("submit", validate, true);
  return () => {
    form.removeEventListener("input", clear);
    form.removeEventListener("change", clear);
    form.removeEventListener("submit", validate, true);
  };
}
function fieldMessage(
  field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement,
) {
  if (field.validity.valueMissing) return "Complete this field.";
  if (
    field.validity.typeMismatch &&
    field instanceof HTMLInputElement &&
    field.type === "email"
  )
    return "Enter a valid email address.";
  if (
    field.validity.tooShort ||
    field.validity.tooLong ||
    field.validity.patternMismatch
  )
    return "Check the format and length of this field.";
  return field.validationMessage || "Check this field.";
}
export function prepareForms(scope: ParentNode) {
  scope.querySelectorAll<HTMLFormElement>("form").forEach((form) => {
    if (form.dataset.uxValidation) return;
    form.dataset.uxValidation = "true";
    bindValidation(form);
  });
}
