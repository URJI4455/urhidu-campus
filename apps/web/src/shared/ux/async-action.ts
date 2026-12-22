import { notifyError } from "./feedback";
import { clearFormErrors, showFormError } from "./validation";

export type LoadingStage = { after: number; message: string };
export type ActionOptions = {
  label: string;
  stages?: readonly LoadingStage[];
  form?: HTMLFormElement | null;
};
export const signInStages: readonly LoadingStage[] = [
  { after: 3000, message: "Connecting securely..." },
  { after: 8000, message: "This is taking longer than usual. Please wait..." },
];
export function showLoadingMessage(
  initial: string,
  stages: readonly LoadingStage[] = [],
) {
  const status = document.createElement("div");
  status.className = "ux-page-loading";
  status.setAttribute("role", "status");
  status.textContent = initial;
  document.body.append(status);
  const timers = stages.map((stage) =>
    window.setTimeout(() => {
      status.textContent = stage.message;
    }, stage.after),
  );
  return () => {
    timers.forEach((timer) => window.clearTimeout(timer));
    status.remove();
  };
}
export function setLoadingLabel(form: HTMLFormElement, label: string) {
  const button = form.querySelector<HTMLButtonElement>(
    'button[aria-busy="true"]',
  );
  if (!button) return;
  button.textContent = label;
  const status = button.nextElementSibling;
  if (status?.classList.contains("ux-loading-status"))
    status.textContent = label;
}
const running = new WeakSet<HTMLElement>();
export async function runAction<T>(
  button: HTMLButtonElement | null,
  options: ActionOptions,
  task: () => Promise<T>,
): Promise<T | undefined> {
  const key = options.form ?? button;
  if (key && running.has(key)) return undefined;
  if (key) running.add(key);
  if (options.form) clearFormErrors(options.form);
  const originalNodes = button ? Array.from(button.childNodes) : [];
  const hadFocus = button === document.activeElement;
  const wasDisabled = button?.disabled ?? false;
  const timers: number[] = [];
  let status: HTMLElement | undefined;
  if (button) {
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.textContent = options.label;
    status = document.createElement("span");
    status.className = "ux-loading-status";
    status.setAttribute("role", "status");
    status.textContent = options.label;
    button.insertAdjacentElement("afterend", status);
  }
  for (const stage of options.stages ?? []) {
    timers.push(
      window.setTimeout(() => {
        if (button) button.textContent = stage.message;
        if (status) status.textContent = stage.message;
      }, stage.after),
    );
  }
  try {
    return await task();
  } finally {
    timers.forEach((timer) => window.clearTimeout(timer));
    status?.remove();
    if (button) {
      button.disabled = wasDisabled;
      button.removeAttribute("aria-busy");
      button.replaceChildren(...originalNodes);
      if (
        hadFocus &&
        button.isConnected &&
        document.activeElement === document.body
      )
        button.focus();
    }
    if (key) running.delete(key);
  }
}
export function wrapAction<E extends Event>(
  handler: (event: E) => unknown,
): (event: E) => void {
  return (event) => {
    const target = event.currentTarget;
    const form = target instanceof HTMLFormElement ? target : null;
    if (form && event.type === "submit") event.preventDefault();
    const button =
      event instanceof SubmitEvent
        ? event.submitter instanceof HTMLButtonElement
          ? event.submitter
          : (form?.querySelector<HTMLButtonElement>(
              'button[type="submit"],button:not([type])',
            ) ?? null)
        : target instanceof HTMLButtonElement
          ? target
          : null;
    const id = form?.id ?? button?.id ?? "";
    const labels: Record<string, string> = {
      "login-form": "Signing you in...",
      "register-form": "Creating your account...",
      "reset-request": "Sending reset link...",
      "complete-reset": "Resetting password...",
      "verification-form": "Submitting for review...",
      "listing-form": "Publishing your listing...",
      "report-form": "Submitting report...",
      "profile-form": "Saving changes...",
      "notification-preferences": "Saving preferences...",
      "change-password": "Changing password...",
      "delete-account-form": "Deleting account...",
      "resend-email": "Sending verification email...",
      signout: "Signing out...",
      "mfa-setup": "Generating setup code...",
      "mfa-confirm": "Confirming setup...",
      "mfa-login": "Verifying code...",
    };
    const buttonLabels: Record<string, string> = {
      deleteListing: "Deleting listing...",
      deleteReport: "Deleting report...",
      listingStatus: "Updating listing...",
      contact: "Loading contact...",
      lfContact: "Loading contact...",
      verification: "Recording decision...",
      appeal: "Recording decision...",
      triage: "Updating report...",
    };
    const actionLabel =
      button &&
      Object.entries(buttonLabels).find(([key]) => key in button.dataset)?.[1];
    const options: ActionOptions = {
      label: labels[id] ?? actionLabel ?? "Working...",
      form,
      ...(id === "login-form" ? { stages: signInStages } : {}),
    };
    void runAction(button, options, async () => handler(event)).catch(
      (error) => {
        if (form?.isConnected) showFormError(form, error);
        else notifyError(error);
      },
    );
  };
}
