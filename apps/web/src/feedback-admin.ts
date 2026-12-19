import { api } from "./api";
import { feedbackRatings, feedbackTypes } from "./feedback-ui";
import { escapeHtml as esc } from "./ui-utils";

const services = [
  "home",
  "marketplace",
  "lost_found",
  "account",
  "notifications",
  "profile",
];
let filters = { service: "", type: "", date: "", status: "", rating: "" };
let selected = "";

function options(values: readonly string[], current: string) {
  return values
    .map(
      (value) =>
        `<option value="${esc(value)}" ${value === current ? "selected" : ""}>${esc(value.replaceAll("_", " "))}</option>`,
    )
    .join("");
}
function typeLabel(value: string) {
  return feedbackTypes.find(([key]) => key === value)?.[1] ?? value;
}
function ratingLabel(value: number | null) {
  return value && value >= 1 && value <= 5
    ? `${feedbackRatings[value - 1]} ${value}/5`
    : "Not rated";
}

export async function feedbackInbox(): Promise<string> {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const result = await api<{ feedback: any[] }>(`/admin/feedback?${query}`);
  const detail = selected
    ? (
        await api<{ feedback: any }>(
          `/admin/feedback/${encodeURIComponent(selected)}`,
        )
      ).feedback
    : null;
  return `<form class="feedback-filters form-grid">
    <label>Service<select name="service"><option value="">All services</option>${options(services, filters.service)}</select></label>
    <label>Type<select name="type"><option value="">All types</option>${feedbackTypes.map(([value, label]) => `<option value="${value}" ${value === filters.type ? "selected" : ""}>${label}</option>`).join("")}</select></label>
    <label>Submission date<input type="date" name="date" value="${esc(filters.date)}"/></label>
    <label>Status<select name="status"><option value="">All statuses</option>${options(["new", "reviewed"], filters.status)}</select></label>
    <label>Rating<select name="rating"><option value="">All ratings</option>${options(["1", "2", "3", "4", "5"], filters.rating)}</select></label>
    <button class="button secondary" type="submit">Apply filters</button>
  </form>
  <div class="feedback-inbox">${
    result.feedback
      .map(
        (row) => `<article class="admin-row"><div>
    <strong>${esc(typeLabel(row.type))} · @${esc(row.username)}</strong>
    <p>${esc(String(row.message).slice(0, 140))}</p>
    <small>${esc(row.id)} · ${esc(row.service)} · ${esc(ratingLabel(row.rating))} · ${esc(row.status)} · ${esc(new Date(row.created_at).toLocaleString())}</small>
    ${row.related_entity_id ? `<p>${esc(row.related_entity_type)} · ${esc(row.related_entity_id)}</p>` : ""}
    </div><button class="button secondary" type="button" data-feedback-open="${esc(row.id)}">View</button></article>`,
      )
      .join("") || "<p>No feedback matches these filters.</p>"
  }</div>
  ${
    detail
      ? `<section class="feedback-detail panel"><h3>Feedback ${esc(detail.id)}</h3>
    <p>@${esc(detail.username)} · ${esc(typeLabel(detail.type))}</p>
    <p class="feedback-message">${esc(detail.message)}</p>
    <p>${esc(ratingLabel(detail.rating))} · ${esc(detail.service)} · ${esc(detail.status)}</p>
    <p>${esc(new Date(detail.created_at).toLocaleString())}</p>
    ${detail.related_entity_id ? `<p>${esc(detail.related_entity_type)} · ${esc(detail.related_entity_id)}</p>` : ""}
    ${detail.status === "new" ? '<button class="button primary" type="button" data-feedback-review>Mark reviewed</button>' : ""}
    <button class="button secondary" type="button" data-feedback-close>Close details</button>
  </section>`
      : ""
  }`;
}

export function bindFeedbackInbox(scope: ParentNode, refresh: () => void) {
  scope
    .querySelector<HTMLFormElement>(".feedback-filters")
    ?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget as HTMLFormElement);
      filters = {
        service: String(form.get("service") ?? ""),
        type: String(form.get("type") ?? ""),
        date: String(form.get("date") ?? ""),
        status: String(form.get("status") ?? ""),
        rating: String(form.get("rating") ?? ""),
      };
      selected = "";
      refresh();
    });
  scope
    .querySelectorAll<HTMLButtonElement>("[data-feedback-open]")
    .forEach((button) =>
      button.addEventListener("click", () => {
        selected = button.dataset.feedbackOpen ?? "";
        refresh();
      }),
    );
  scope
    .querySelector("[data-feedback-close]")
    ?.addEventListener("click", () => {
      selected = "";
      refresh();
    });
  scope
    .querySelector<HTMLButtonElement>("[data-feedback-review]")
    ?.addEventListener("click", async (event) => {
      const button = event.currentTarget as HTMLButtonElement;
      if (button.disabled) return;
      button.disabled = true;
      try {
        await api(`/admin/feedback/${encodeURIComponent(selected)}`, {
          method: "PATCH",
          body: JSON.stringify({ status: "reviewed" }),
        });
        refresh();
      } catch (error) {
        const message = document.createElement("p");
        message.setAttribute("role", "alert");
        message.textContent =
          error instanceof Error ? error.message : "Could not update feedback.";
        button.after(message);
      } finally {
        button.disabled = false;
      }
    });
}
