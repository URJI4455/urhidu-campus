import { api } from "./api";

// Enable only after the feedback API and database integration are deployed.
export const feedbackIntegrationReady = true;

export type FeedbackContext = {
  service: string;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
};

export const feedbackTypes = [
  ["bug", "Problem / Bug"],
  ["suggestion", "Suggestion"],
  ["ux", "User Experience"],
  ["general", "General Feedback"],
] as const;

export const feedbackRatings = ["😞", "😕", "😐", "🙂", "😍"];
const ratingLabels = ["Very poor", "Poor", "Okay", "Good", "Excellent"];

export function feedbackContext(
  page: string,
  params: URLSearchParams,
  reportType?: string,
): FeedbackContext | null {
  const services: Record<string, string> = {
    home: "home",
    marketplace: "marketplace",
    "create-listing": "marketplace",
    listing: "marketplace",
    "lost-found": "lost_found",
    "create-report": "lost_found",
    "report-detail": "lost_found",
    matches: "lost_found",
    account: "account",
    "my-activity": "account",
    notifications: "notifications",
    profile: "profile",
  };
  const service = services[page];
  if (!service) return null;
  const id = params.get("id");
  const entity =
    page === "listing"
      ? "listing"
      : page === "report-detail" && reportType === "lost"
        ? "lost_report"
        : page === "report-detail" && reportType === "found"
          ? "found_report"
          : null;
  return {
    service,
    relatedEntityType: id && entity ? entity : null,
    relatedEntityId: id && entity ? id : null,
  };
}

export function feedbackButton(): string {
  return '<button type="button" class="feedback-trigger" aria-label="Give feedback"><span class="feedback-icon" aria-hidden="true">✎</span> <span>Feedback</span></button>';
}

export function bindFeedback(scope: ParentNode, context: FeedbackContext) {
  scope
    .querySelector(".feedback-trigger")
    ?.addEventListener("click", () => openFeedback(context));
}

function openFeedback(context: FeedbackContext) {
  if (document.querySelector(".feedback-dialog")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "app-dialog feedback-dialog";
  dialog.setAttribute("aria-labelledby", "feedback-title");
  dialog.innerHTML = `<form class="form-stack">
    <div class="feedback-heading"><h2 id="feedback-title">Share feedback</h2><button type="button" class="link-button" data-close aria-label="Close feedback">Close</button></div>
    <label>Feedback type<select name="type" required><option value="">Choose a type</option>${feedbackTypes.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}</select></label>
    <label>Message<textarea name="message" maxlength="2000" rows="5" required></textarea><small data-count>0 / 2000</small></label>
    <fieldset class="rating-field"><legend>How is your experience with Campus? <small>Optional</small></legend>
      <div class="rating-options">${feedbackRatings.map((emoji, i) => `<label title="${ratingLabels[i]}"><input type="radio" name="rating" value="${i + 1}" aria-label="${ratingLabels[i]}"/><span aria-hidden="true">${emoji}</span></label>`).join("")}</div>
    </fieldset>
    <p class="feedback-error" role="alert" hidden></p>
    <button class="button primary" type="submit">Submit feedback</button>
  </form>`;
  const form = dialog.querySelector("form")!;
  const message = form.elements.namedItem("message") as HTMLTextAreaElement;
  const count = dialog.querySelector<HTMLElement>("[data-count]")!;
  const error = dialog.querySelector<HTMLElement>(".feedback-error")!;
  const submit = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
  message.addEventListener("input", () => {
    count.textContent = `${message.value.length} / 2000`;
  });
  dialog.querySelector("[data-close]")!.addEventListener("click", () => {
    if (!submit.disabled) dialog.close();
  });
  dialog.addEventListener("cancel", (event) => {
    if (submit.disabled) event.preventDefault();
  });
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const values = new FormData(form);
    const text = message.value.trim();
    if (!text || text.length > 2000) {
      error.textContent = "Enter a message of up to 2,000 characters.";
      error.hidden = false;
      message.focus();
      return;
    }
    submit.disabled = true;
    submit.textContent = "Submitting…";
    error.hidden = true;
    try {
      await api("/feedback", {
        method: "POST",
        body: JSON.stringify({
          type: values.get("type"),
          message: text,
          rating: values.get("rating") ? Number(values.get("rating")) : null,
          ...context,
        }),
      });
      dialog.close();
      const toast = document.createElement("div");
      toast.className = "toast";
      toast.setAttribute("role", "status");
      toast.textContent = "Thank you for your feedback.";
      document.body.append(toast);
      window.setTimeout(() => toast.remove(), 4000);
    } catch (reason) {
      error.textContent =
        reason instanceof Error
          ? reason.message
          : "Could not submit feedback. Please try again.";
      error.hidden = false;
    } finally {
      submit.disabled = false;
      submit.textContent = "Submit feedback";
    }
  });
  document.body.append(dialog);
  dialog.showModal();
}
