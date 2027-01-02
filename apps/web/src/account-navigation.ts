import { installationSectionAvailable } from "./installation";
import { avatar, verifiedBadge } from "./feed-ui";
import { themeControl, syncThemeControls } from "./theme";

type Entry = {
  id: string;
  title: string;
  icon: string;
  description?: string;
  kind: "section" | "page";
  install?: boolean;
};

const groups: { title: string; entries: Entry[] }[] = [
  {
    title: "My Account",
    entries: [
      {
        id: "profile",
        title: "Profile",
        icon: "person-circle",
        description: "View and edit your profile and username",
        kind: "section",
      },
      {
        id: "verification",
        title: "Verification status",
        icon: "patch-check",
        kind: "section",
      },
    ],
  },
  {
    title: "Account & Security",
    entries: [
      {
        id: "password",
        title: "Change password",
        icon: "key",
        kind: "section",
      },
      { id: "username", title: "Username", icon: "at", kind: "section" },
      {
        id: "sessions",
        title: "Active sessions",
        icon: "devices",
        kind: "section",
      },
      {
        id: "delete-account",
        title: "Delete account",
        icon: "person-x",
        kind: "page",
      },
    ],
  },
  {
    title: "Activity & Safety",
    entries: [
      {
        id: "my-activity",
        title: "My activity",
        icon: "activity",
        kind: "page",
      },
      {
        id: "restrictions",
        title: "Restrictions & appeals",
        icon: "flag",
        kind: "section",
      },
    ],
  },
  {
    title: "Preferences",
    entries: [
      {
        id: "theme",
        title: "Appearance",
        icon: "moon-stars",
        description: "Choose the platform theme",
        kind: "section",
      },
      {
        id: "notifications",
        title: "Notifications",
        icon: "bell",
        description: "View notices and email preferences",
        kind: "section",
      },
      {
        id: "installation",
        title: "App installation",
        icon: "download",
        kind: "section",
        install: true,
      },
    ],
  },
  {
    title: "Help & Information",
    entries: [
      {
        id: "help",
        title: "Help Center",
        icon: "question-circle",
        description: "Browse guides and frequently asked questions",
        kind: "page",
      },
    ],
  },
];

export function accountNavigation(affiliateAvailable = false): string {
  return `<nav class="account-navigation" aria-label="Account navigation">${groups
    .map(
      (group) =>
        `<section class="account-nav-group"><h2>${group.title}</h2><div class="account-nav-list">${group.entries
          .map(
            (entry) =>
              `<a class="account-nav-row" href="/?page=${entry.kind === "page" ? entry.id : "account&section=" + entry.id}" ${entry.kind === "section" ? `data-account-section="${entry.id}"` : `data-account-destination="${entry.id}"`} ${entry.install ? "data-install-nav" : ""}>
        <span class="account-nav-icon" aria-hidden="true"><i class="bi bi-${entry.icon}"></i></span>
        <span class="account-nav-label"><strong>${entry.title}</strong>${entry.description ? `<small>${entry.description}</small>` : ""}</span>
        <span aria-hidden="true" class="account-nav-arrow">›</span></a>`,
          )
          .join("")}</div></section>`,
    )
    .join("")}${affiliateAvailable ? `<section class="account-nav-group"><h2>Campus Programs</h2><div class="account-nav-list"><a class="account-nav-row" href="/?page=affiliate-dashboard" data-account-destination="affiliate-dashboard"><span class="account-nav-icon" aria-hidden="true"><i class="bi bi-people"></i></span><span class="account-nav-label"><strong>Affiliate dashboard</strong><small>Referral link, wallet and withdrawals</small></span><span aria-hidden="true" class="account-nav-arrow">›</span></a></div></section>` : ""}<section class="account-nav-group account-nav-session"><div class="account-nav-list"><button class="account-nav-row account-signout" type="button" data-account-signout>
        <span class="account-nav-icon" aria-hidden="true"><i class="bi bi-box-arrow-right"></i></span>
        <span class="account-nav-label"><strong>Sign out</strong></span>
        <span aria-hidden="true" class="account-nav-arrow">›</span></button></div></section></nav>`;
}

export function organizeAccountNavigation(
  root: HTMLElement,
  section: string | null,
  navigateSection: (id: string) => void,
  navigatePage: (id: string) => void,
  identity?: { username: string; verified: boolean },
  signOut?: () => void,
) {
  const grid = root.querySelector<HTMLElement>(".account-grid");
  const profile = grid?.querySelector<HTMLElement>(
    ":scope > .panel:last-child",
  );
  const verification = grid?.querySelector<HTMLElement>(
    ":scope > .panel:first-child",
  );
  if (!grid || !profile || !verification) return;
  const restrictions = root.querySelector<HTMLElement>("#main > section.panel");
  const install = root.querySelector<HTMLElement>(
    '[data-install-slot="account"]',
  );
  const panels: HTMLElement[] = [];
  let panel = document.createElement("section");
  panel.className = "panel account-panel";
  panels.push(panel);
  for (const node of Array.from(profile.childNodes)) {
    if (node instanceof HTMLElement && node.tagName === "HR") {
      panel = document.createElement("section");
      panel.className = "panel account-panel";
      panels.push(panel);
    } else if (node instanceof HTMLElement && node.tagName === "H3") {
      const title = document.createElement("h2");
      title.textContent = node.textContent;
      panel.append(title);
    } else panel.append(node);
  }
  const destinations: Record<string, HTMLElement | null | undefined> = {
    profile: panels[0],
    username: panels[0],
    notifications: panels[1],
    password: panels[2],
    sessions: panels[3],
    verification,
    restrictions,
    installation: install,
  };
  const appearance = document.createElement("section");
  appearance.className = "panel account-panel";
  appearance.innerHTML =
    "<h2>Appearance</h2><p>Choose the theme for Campus on this browser.</p>" +
    themeControl();
  destinations.theme = appearance;
  if (identity && panels[0]) {
    const title = panels[0].querySelector("h2");
    const image = panels[0].querySelector<HTMLImageElement>(".profile-avatar");
    if (image) {
      const holder = document.createElement("span");
      holder.className = "avatar";
      image.replaceWith(holder);
      image.classList.remove("profile-avatar");
      holder.append(image);
    } else
      title?.insertAdjacentHTML("afterend", avatar(identity.username, null));
    if (identity.verified)
      title?.insertAdjacentHTML("beforeend", verifiedBadge(true));
    if (identity.verified) {
      const link = document.createElement("a");
      link.className = "link-button";
      link.href = `/?page=profile&u=${encodeURIComponent(identity.username)}&from=account`;
      link.textContent = "View student profile";
      panels[0].append(link);
    }
  }
  const notificationLink = panels[4]?.querySelector(
    '[data-page="notifications"]',
  );
  if (notificationLink) panels[1].append(notificationLink);
  const container = document.createElement("div");
  container.className = "account-content";
  const entry = groups
    .flatMap((group) => group.entries)
    .find((item) => item.kind === "section" && item.id === section);
  if (entry && destinations[entry.id]) {
    if (entry.id === "username") {
      const profilePanel = panels[0];
      const title = profilePanel.querySelector("h2");
      if (title) title.textContent = "Username";
      profilePanel
        .querySelectorAll<HTMLElement>("img, #profile-form label")
        .forEach((el) => {
          if (!el.querySelector('[name="username"]')) el.hidden = true;
        });
      profilePanel.querySelectorAll<HTMLElement>("a, .avatar").forEach((el) => {
        el.hidden = true;
      });
    }
    const back = document.createElement("button");
    back.type = "button";
    back.className = "link-button account-back";
    back.textContent = "‹ Back to Account";
    back.addEventListener("click", () => navigateSection(""));
    container.append(back);
    if (entry.id === "installation") container.append(install!);
    else container.append(destinations[entry.id]!);
  } else {
    container.innerHTML = accountNavigation(Boolean(identity?.verified));
    const installRow =
      container.querySelector<HTMLElement>("[data-install-nav]");
    if (installRow) installRow.hidden = !installationSectionAvailable();
    container
      .querySelectorAll<HTMLElement>("[data-account-section]")
      .forEach((el) =>
        el.addEventListener("click", (event) => {
          event.preventDefault();
          navigateSection(el.dataset.accountSection!);
        }),
      );
    container
      .querySelectorAll<HTMLElement>("[data-account-destination]")
      .forEach((el) =>
        el.addEventListener("click", (event) => {
          event.preventDefault();
          navigatePage(el.dataset.accountDestination!);
        }),
      );
    container
      .querySelector<HTMLElement>("[data-account-signout]")
      ?.addEventListener("click", () => signOut?.());
  }
  grid.replaceWith(container);
  syncThemeControls();
  if (restrictions && !container.contains(restrictions)) restrictions.remove();
  if (install && !container.contains(install)) install.remove();
}
