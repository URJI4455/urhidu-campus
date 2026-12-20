const STORAGE_KEY = "urhidu-campus-installation";
export const BANNER_DELAY = 60_000;
export const CONFIRMATION_DURATION = 5 * 60_000;

export type InstallationState = {
  dismissed: boolean;
  installedAt: number | null;
};

type InstallPromptEvent = Event & {
  prompt: () => Promise<unknown>;
};

const emptyState = (): InstallationState => ({
  dismissed: false,
  installedAt: null,
});

export function readInstallationState(
  storage: Pick<Storage, "getItem">,
): InstallationState {
  try {
    const value = JSON.parse(storage.getItem(STORAGE_KEY) ?? "null");
    return {
      dismissed: value?.dismissed === true,
      installedAt:
        typeof value?.installedAt === "number" &&
        Number.isFinite(value.installedAt) &&
        value.installedAt > 0
          ? value.installedAt
          : null,
    };
  } catch {
    return emptyState();
  }
}

export function accountInstallationStatus(
  state: InstallationState,
  now: number,
): "install" | "installed" | "hidden" {
  if (state.installedAt === null) return "install";
  return now < state.installedAt + CONFIRMATION_DURATION
    ? "installed"
    : "hidden";
}

// Counts foreground time across visibility changes within the current page session.
export class ForegroundClock {
  private elapsed = 0;
  private started: number | null = null;
  setVisible(visible: boolean, now: number) {
    if (visible && this.started === null) this.started = now;
    if (!visible && this.started !== null) {
      this.elapsed += Math.max(0, now - this.started);
      this.started = null;
    }
  }
  time(now: number) {
    return (
      this.elapsed +
      (this.started === null ? 0 : Math.max(0, now - this.started))
    );
  }
}

export class InstallationController {
  private listeners = new AbortController();
  private state = this.load();
  private clock = new ForegroundClock();
  private promptEvent: InstallPromptEvent | null = null;
  private home: HTMLElement | null = null;
  private account: HTMLElement | null = null;
  private successVisible = false;
  private timer: number | undefined;
  private suspended = false;
  private prompting = false;
  private displayMode = window.matchMedia("(display-mode: standalone)");

  constructor() {
    const options = { signal: this.listeners.signal };
    this.clock.setVisible(!document.hidden, performance.now());
    document.addEventListener(
      "visibilitychange",
      () => this.visibilityChanged(),
      options,
    );
    window.addEventListener(
      "pagehide",
      () => {
        this.suspended = true;
        this.visibilityChanged();
      },
      options,
    );
    window.addEventListener(
      "pageshow",
      () => {
        this.suspended = false;
        this.visibilityChanged();
        this.checkStandalone();
      },
      options,
    );
    this.displayMode.addEventListener(
      "change",
      () => this.checkStandalone(),
      options,
    );
    window.addEventListener(
      "beforeinstallprompt",
      (event) => {
        event.preventDefault();
        if (!this.state.installedAt)
          this.promptEvent = event as InstallPromptEvent;
      },
      options,
    );
    window.addEventListener("appinstalled", () => this.confirm(), options);
    window.addEventListener(
      "storage",
      (event) => {
        if (event.key !== STORAGE_KEY && event.key !== null) return;
        const previous = this.state;
        this.state = this.load();
        if (!previous.installedAt && this.state.installedAt) {
          this.successVisible = Boolean(
            this.home?.querySelector("[data-install-action]"),
          );
          this.promptEvent = null;
        }
        this.update();
      },
      options,
    );
    this.checkStandalone();
  }

  destroy() {
    this.listeners.abort();
    window.clearTimeout(this.timer);
    this.home = null;
    this.account = null;
  }

  private load(): InstallationState {
    try {
      return readInstallationState(window.localStorage);
    } catch {
      return emptyState();
    }
  }
  private save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      /* Storage may be unavailable. */
    }
  }
  private checkStandalone() {
    const iosStandalone =
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (this.displayMode.matches || iosStandalone) this.confirm();
  }
  private visibilityChanged() {
    this.clock.setVisible(
      !document.hidden && !this.suspended,
      performance.now(),
    );
    this.update();
  }
  private confirm() {
    if (this.state.installedAt === null) {
      this.successVisible = Boolean(
        this.home?.querySelector("[data-install-action]"),
      );
      this.state.installedAt = Date.now();
      this.save();
    }
    this.promptEvent = null;
    this.update();
  }
  private dismiss() {
    this.state.dismissed = true;
    this.successVisible = false;
    this.save();
    this.update();
  }

  mount(home: HTMLElement | null, account: HTMLElement | null) {
    this.home = home;
    this.account = account;
    this.update();
  }

  sectionAvailable() {
    return accountInstallationStatus(this.state, Date.now()) !== "hidden";
  }

  private update() {
    window.clearTimeout(this.timer);
    const now = Date.now();
    const elapsed = this.clock.time(performance.now());
    const status = accountInstallationStatus(this.state, now);
    document
      .querySelectorAll<HTMLElement>("[data-install-nav]")
      .forEach((row) => {
        row.hidden = status === "hidden";
      });
    if (this.home) {
      const success =
        this.successVisible && status === "installed" && !this.state.dismissed;
      const offer =
        this.state.installedAt === null &&
        !this.state.dismissed &&
        elapsed > BANNER_DELAY;
      this.renderSlot(
        this.home,
        success || offer
          ? `<section class="install-banner" aria-label="URHIDU Campus installation">
            <div><strong>${success ? "App Installed" : "Install URHIDU Campus"}</strong>
            <p>${success ? "URHIDU Campus is ready to open as an app." : "Keep URHIDU Campus handy on your device."}</p></div>
            ${offer ? '<button class="button primary" type="button" data-install-action>Install</button>' : ""}
            <button class="install-close" type="button" data-install-dismiss aria-label="Dismiss installation banner">×</button>
          </section>`
          : "",
      );
    }
    if (this.account) {
      this.renderSlot(
        this.account,
        status === "hidden"
          ? ""
          : `<section class="panel install-account"><h2>${status === "installed" ? "Installed" : "Install URHIDU Campus"}</h2>
          <p>${status === "installed" ? "URHIDU Campus is installed on this device." : "Add URHIDU Campus to your device for easy access."}</p>
          ${status === "install" ? '<button class="button primary" type="button" data-install-action>Install URHIDU Campus</button>' : '<p role="status">App Installed</p>'}
        </section>`,
      );
    }
    const delays: number[] = [];
    if (
      !this.state.installedAt &&
      !this.state.dismissed &&
      elapsed <= BANNER_DELAY &&
      !document.hidden &&
      !this.suspended
    )
      delays.push(BANNER_DELAY - elapsed + 1);
    if (status === "installed" && this.state.installedAt !== null)
      delays.push(this.state.installedAt + CONFIRMATION_DURATION - now);
    if (delays.length)
      this.timer = window.setTimeout(
        () => this.update(),
        Math.max(1, Math.min(...delays)),
      );
  }

  private renderSlot(slot: HTMLElement, html: string) {
    if (slot.innerHTML === html) return;
    slot.innerHTML = html;
    slot.hidden = !html;
    slot
      .querySelector("[data-install-dismiss]")
      ?.addEventListener("click", () => this.dismiss());
    slot
      .querySelector("[data-install-action]")
      ?.addEventListener("click", () => void this.install());
  }

  private async install() {
    if (this.state.installedAt || this.prompting) return;
    if (this.promptEvent) {
      const prompt = this.promptEvent;
      this.promptEvent = null;
      this.prompting = true;
      try {
        await prompt.prompt();
      } catch {
        this.instructions();
      } finally {
        this.prompting = false;
      }
      // Only appinstalled or standalone mode confirms installation.
      return;
    }
    this.instructions();
  }

  private instructions() {
    if (document.querySelector(".install-instructions")) return;
    const ios =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const android = /Android/i.test(navigator.userAgent);
    const dialog = document.createElement("dialog");
    dialog.className = "app-dialog install-instructions";
    dialog.innerHTML = `<form method="dialog" class="form-stack"><h2>Install URHIDU Campus</h2>
      <p>${
        ios
          ? "In Safari, tap Share, then Add to Home Screen. Open URHIDU Campus from your Home Screen to confirm installation."
          : android
            ? "Open your browser menu and choose Install app or Add to Home screen. Open the installed app to confirm."
            : "Use your browser's install icon in the address bar or choose Install URHIDU Campus from the browser menu, if available."
      }</p>
      <button class="button primary">Close</button></form>`;
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }
}

let controller: InstallationController | undefined;
export function startInstallation() {
  controller ??= new InstallationController();
}
export function installationSectionAvailable() {
  return controller?.sectionAvailable() ?? true;
}
export function mountInstallation(
  home: HTMLElement | null,
  account: HTMLElement | null,
) {
  startInstallation();
  controller!.mount(home, account);
}

export function installationSlot(page: string, signedIn: boolean) {
  return signedIn && (page === "home" || page === "account")
    ? `<div data-install-slot="${page}" hidden></div>`
    : "";
}
