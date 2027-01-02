import { businessImageUrl, adminBusinessImageUrl } from "../../api";
import { escapeHtml } from "../../ui-utils";

export function businessPhotoMarkup(b: any, fallback: string, admin = false) {
  const icon =
    fallback === "▧" ? "printer" : fallback === "✂" ? "scissors" : "building";
  const fallbackMarkup = `<i class="bi bi-${icon}" aria-hidden="true"></i>`;
  if (!b.image_media_id)
    return `<span class="provider-business-icon" aria-hidden="true">${fallbackMarkup}</span>`;
  const url =
    (admin ? adminBusinessImageUrl(b.id) : businessImageUrl(b.id)) +
    "?v=" +
    encodeURIComponent(b.image_media_id);
  return `<span class="business-photo-frame" data-business-photo="${escapeHtml(url)}">
    <img class="business-photo" alt="" hidden><span class="provider-business-icon photo-fallback" aria-hidden="true">${fallbackMarkup}</span></span>`;
}
// Load through the API so the browser can display photos served from a separate API origin.
export function bindBusinessPhotos(root: ParentNode) {
  root
    .querySelectorAll<HTMLElement>("[data-business-photo]")
    .forEach((frame) => {
      if (frame.dataset.loading) return;
      frame.dataset.loading = "true";
      const img = frame.querySelector<HTMLImageElement>("img")!,
        fallback = frame.querySelector<HTMLElement>(".photo-fallback")!;
      void (async () => {
        try {
          const response = await fetch(frame.dataset.businessPhoto!, {
            credentials: "include",
          });
          if (!response.ok) return;
          const blob = await response.blob();
          if (!frame.isConnected) return;
          const url = URL.createObjectURL(blob);
          img.onload = () => {
            URL.revokeObjectURL(url);
            img.hidden = false;
            fallback.hidden = true;
            frame.classList.add("photo-loaded");
          };
          img.onerror = () => {
            URL.revokeObjectURL(url);
            img.hidden = true;
            fallback.hidden = false;
          };
          img.src = url;
        } catch {
          /* Keep the category icon when the photo is unavailable. */
        }
      })();
    });
}
