export function adminPanelFromLocation(
  location: Pick<Location, "search" | "hash"> = window.location,
) {
  return (
    new URLSearchParams(location.search).get("section") ||
    location.hash.replace(/^#/, "") ||
    "overview"
  );
}
export function adminSectionUrl(
  section: string,
  search = window.location.search,
) {
  const params = new URLSearchParams(search);
  params.set("page", "admin");
  if (section === "overview") params.delete("section");
  else params.set("section", section);
  return "/?" + params.toString();
}
