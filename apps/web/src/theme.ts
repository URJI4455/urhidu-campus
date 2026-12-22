import "./theme.css";

const key = "campus:theme";
export type Theme = "light" | "dark";
let theme: Theme = "light";
try {
  if (localStorage.getItem(key) === "dark") theme = "dark";
} catch {}
function apply() {
  document.documentElement.dataset.theme = theme;
  document
    .querySelectorAll<HTMLSelectElement>("[data-theme-select]")
    .forEach((el) => {
      el.value = theme;
    });
}
export function themeControl() {
  return '<label class="theme-control"><span>Theme</span><select data-theme-select aria-label="Platform theme"><option value="light">Light</option><option value="dark">Dark</option></select></label>';
}
export function initializeTheme() {
  apply();
  document.addEventListener("change", (event) => {
    const target = event.target;
    if (
      !(target instanceof HTMLSelectElement) ||
      !target.matches("[data-theme-select]")
    )
      return;
    theme = target.value === "dark" ? "dark" : "light";
    try {
      localStorage.setItem(key, theme);
    } catch {}
    apply();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== key) return;
    theme = event.newValue === "dark" ? "dark" : "light";
    apply();
  });
}
export function syncThemeControls() {
  apply();
}
