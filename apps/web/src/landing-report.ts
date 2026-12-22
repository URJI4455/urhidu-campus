import { api } from "./api";
import { escapeHtml as esc } from "./ui-utils";

type Report = {
  unique_visitors: number;
  returning_visitors: number;
  visits: number;
  total_clicks: number;
  clicks: { button: string; count: number }[];
  trend: { day: string; visits: number }[];
  days: number;
  timezone: string;
};
const labels: Record<string, string> = {
  login: "Login",
  get_started: "Get Started",
  explore: "Explore Campus",
  learn_more: "Learn More",
  final_get_started: "Get Started with Campus",
};
function reportView(d: Report) {
  const max = Math.max(1, ...d.trend.map((x) => x.visits));
  return (
    '<div class="landing-report-metrics">' +
    [
      ["Unique visitors", d.unique_visitors],
      ["Returning visitors", d.returning_visitors],
      ["Visits", d.visits],
      ["Button clicks", d.total_clicks],
    ]
      .map(
        ([label, n]) =>
          "<div><small>" + label + "</small><strong>" + n + "</strong></div>",
      )
      .join("") +
    "</div>" +
    '<p class="muted">Lifetime totals. Returning visitors have more than one visit.</p>' +
    '<h4>Clicks by button</h4><div class="table-wrap"><table><thead><tr><th>Button</th><th>Clicks</th></tr></thead><tbody>' +
    d.clicks
      .map(
        (x) =>
          "<tr><td>" +
          esc(labels[x.button] ?? x.button) +
          "</td><td>" +
          x.count +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>" +
    "<h4>Visit trends</h4><label>Period <select data-landing-days>" +
    [7, 30, 90]
      .map(
        (n) =>
          '<option value="' +
          n +
          '" ' +
          (n === d.days ? "selected" : "") +
          ">" +
          n +
          " days</option>",
      )
      .join("") +
    "</select></label>" +
    '<p class="muted">' +
    esc(d.timezone) +
    '</p><div class="table-wrap"><table><thead><tr><th>Day</th><th>Visits</th></tr></thead><tbody>' +
    d.trend
      .map(
        (x) =>
          "<tr><td>" +
          esc(x.day.slice(0, 10)) +
          '</td><td><span class="landing-trend-bar" style="width:' +
          Math.round((x.visits / max) * 100) +
          '%"></span> ' +
          x.visits +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
export async function landingReport() {
  try {
    return (
      '<section class="landing-report"><h3>Landing Page Analytics</h3><div data-landing-report-body>' +
      reportView(await api<Report>("/admin/analytics/landing")) +
      "</div></section>"
    );
  } catch {
    return '<section class="landing-report"><h3>Landing Page Analytics</h3><p>Landing analytics are currently unavailable.</p></section>';
  }
}
export function bindLandingReport(root: HTMLElement) {
  root
    .querySelector<HTMLSelectElement>("[data-landing-days]")
    ?.addEventListener(
      "change",
      async (event) => {
        const select = event.target as HTMLSelectElement;
        const body = select.closest("[data-landing-report-body]")!;
        const days = Number(select.value);
        select.disabled = true;
        try {
          const report = await api<Report>(
            "/admin/analytics/landing?days=" + days,
          );
          body.innerHTML = reportView(report);
          bindLandingReport(root);
        } catch {
          select.disabled = false;
          body.querySelector("[role=status]")?.remove();
          const message = document.createElement("p");
          message.setAttribute("role", "status");
          message.textContent = "Could not load the selected period.";
          body.append(message);
        }
      },
      { once: true },
    );
}
