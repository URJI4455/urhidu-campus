import { mapError } from "./errors";

export type NoticeKind = "success" | "error" | "warning" | "info";
const symbols: Record<NoticeKind, string> = {
  success: "✓",
  error: "!",
  warning: "△",
  info: "i",
};
export function notify(
  message: string,
  kind: NoticeKind = "success",
  persistent = false,
) {
  let host = document.querySelector<HTMLElement>(".ux-notifications");
  if (!host) {
    host = document.createElement("div");
    host.className = "ux-notifications";
    document.body.append(host);
  }
  const notice = document.createElement("div");
  notice.className = "ux-notice ux-" + kind;
  const announcement = document.createElement("div");
  announcement.setAttribute(
    "role",
    kind === "error" || kind === "warning" ? "alert" : "status",
  );
  const icon = document.createElement("span");
  icon.className = "ux-notice-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.textContent = symbols[kind];
  const text = document.createElement("span");
  text.textContent = message;
  announcement.append(icon, text);
  const close = document.createElement("button");
  close.type = "button";
  close.className = "ux-close";
  close.setAttribute("aria-label", "Dismiss notification");
  close.textContent = "×";
  let timer: number | undefined;
  const dismiss = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    notice.remove();
    if (!host!.childElementCount) host!.remove();
  };
  close.addEventListener("click", dismiss, { once: true });
  notice.append(announcement, close);
  host.append(notice);
  if (!persistent)
    timer = window.setTimeout(
      dismiss,
      kind === "error" || kind === "warning" ? 8000 : 4500,
    );
  return dismiss;
}
export function notifyError(error: unknown) {
  return notify(mapError(error).message, "error");
}

function openDialog(
  title: string,
  message: string,
  options: {
    confirm?: string;
    destructive?: boolean;
    input?: boolean;
    multiline?: boolean;
  },
): Promise<string | boolean | null> {
  return new Promise((resolve) => {
    const previous =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const dialog = document.createElement("dialog");
    dialog.className = "app-dialog ux-dialog";
    const heading = document.createElement("h2");
    heading.id = "ux-dialog-title-" + ++dialogId;
    heading.textContent = title;
    dialog.setAttribute("aria-labelledby", heading.id);
    const form = document.createElement("form");
    form.className = "form-stack";
    form.method = "dialog";
    form.append(heading);
    let input: HTMLInputElement | HTMLTextAreaElement | undefined;
    if (options.input) {
      const label = document.createElement("label");
      label.textContent = message;
      input = options.multiline
        ? document.createElement("textarea")
        : document.createElement("input");
      input.maxLength = options.multiline ? 2000 : 200;
      input.required = true;
      label.append(input);
      form.append(label);
    } else {
      const p = document.createElement("p");
      p.className = "ux-dialog-message";
      p.textContent = message;
      form.append(p);
    }
    const actions = document.createElement("div");
    actions.className = "button-row";
    if (options.confirm) {
      const cancel = document.createElement("button");
      cancel.type = "button";
      cancel.className = "button secondary";
      cancel.textContent = "Cancel";
      cancel.addEventListener("click", () => dialog.close("cancel"));
      actions.append(cancel);
    }
    const accept = document.createElement("button");
    accept.type = "submit";
    accept.className = "button " + (options.destructive ? "danger" : "primary");
    accept.textContent = options.confirm ?? "Close";
    actions.append(accept);
    form.append(actions);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      dialog.close("accept");
    });
    dialog.append(form);
    dialog.addEventListener(
      "close",
      () => {
        const result =
          dialog.returnValue === "accept"
            ? input
              ? input.value.trim()
              : true
            : null;
        dialog.remove();
        if (previous?.isConnected) previous.focus();
        resolve(result);
      },
      { once: true },
    );
    document.body.append(dialog);
    dialog.showModal();
    if (input) input.focus();
    else if (options.destructive) actions.querySelector("button")?.focus();
  });
}
let dialogId = 0;
export async function alertDialog(title: string, message: string) {
  await openDialog(title, message, {});
}
export async function confirmDialog(
  title: string,
  message: string,
  destructive = false,
) {
  return (
    (await openDialog(title, message, {
      confirm: destructive ? "Delete" : "Confirm",
      destructive,
    })) === true
  );
}
export async function requestText(
  title: string,
  label: string,
  multiline = false,
) {
  const result = await openDialog(title, label, {
    confirm: "Continue",
    input: true,
    multiline,
  });
  return typeof result === "string" && result ? result : null;
}
