// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BANNER_DELAY,
  CONFIRMATION_DURATION,
  InstallationController,
  installationSlot,
} from "./installation";

let controller: InstallationController;
let home: HTMLElement;
let account: HTMLElement;
let hidden: boolean;
let media: EventTarget & { matches: boolean };
const storage = new Map<string, string>();

function mountHome() {
  controller.mount(home, null);
}
function mountAccount() {
  controller.mount(null, account);
}
function visible(value: boolean) {
  hidden = !value;
  document.dispatchEvent(new Event("visibilitychange"));
}
function restart() {
  controller.destroy();
  controller = new InstallationController();
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-19T12:00:00Z"));
  storage.clear();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
    },
  });
  hidden = false;
  Object.defineProperty(document, "hidden", {
    configurable: true,
    get: () => hidden,
  });
  media = Object.assign(new EventTarget(), { matches: false });
  window.matchMedia = vi.fn(() => media as MediaQueryList);
  document.body.innerHTML = '<div id="home"></div><div id="account"></div>';
  home = document.querySelector("#home")!;
  account = document.querySelector("#account")!;
  controller = new InstallationController();
});
afterEach(() => {
  controller.destroy();
  vi.useRealTimers();
  Reflect.deleteProperty(document, "hidden");
});

describe("installation", () => {
  it("shows the home banner only after more than 60 seconds", () => {
    mountHome();
    expect(home.textContent).toBe("");
    vi.advanceTimersByTime(BANNER_DELAY);
    expect(home.textContent).toBe("");
    vi.advanceTimersByTime(1);
    expect(home.textContent).toContain("Install Campus Share");
  });

  it("excludes background time and resumes the foreground clock", () => {
    mountHome();
    vi.advanceTimersByTime(20_000);
    visible(false);
    vi.advanceTimersByTime(180_000);
    expect(home.textContent).toBe("");
    visible(true);
    vi.advanceTimersByTime(40_000);
    expect(home.textContent).toBe("");
    vi.advanceTimersByTime(1);
    expect(home.textContent).toContain("Install Campus Share");
  });

  it("persists dismissal across navigation and sessions while retaining the account action", () => {
    mountHome();
    vi.advanceTimersByTime(BANNER_DELAY + 1);
    home.querySelector<HTMLButtonElement>("[data-install-dismiss]")!.click();
    expect(home.textContent).toBe("");
    mountAccount();
    expect(account.querySelector("[data-install-action]")?.textContent).toBe(
      "Install Campus Share",
    );
    restart();
    mountHome();
    vi.advanceTimersByTime(BANNER_DELAY + 1);
    expect(home.textContent).toBe("");
    mountAccount();
    expect(account.textContent).toContain("Install Campus Share");
  });

  it("waits for appinstalled even after a prompt is accepted", async () => {
    mountHome();
    vi.advanceTimersByTime(BANNER_DELAY + 1);
    const prompt = vi.fn().mockResolvedValue({ outcome: "accepted" });
    window.dispatchEvent(
      Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt,
      }),
    );
    home.querySelector<HTMLButtonElement>("[data-install-action]")!.click();
    await Promise.resolve();
    expect(prompt).toHaveBeenCalledOnce();
    expect(home.textContent).not.toContain("App Installed");
    window.dispatchEvent(new Event("appinstalled"));
    expect(home.textContent).toContain("App Installed");
    expect(home.querySelector("[data-install-action]")).toBeNull();
    mountAccount();
    expect(account.textContent).toContain("Installed");
  });

  it("keeps confirmation for five minutes and hides it permanently afterward", () => {
    mountAccount();
    window.dispatchEvent(new Event("appinstalled"));
    expect(account.textContent).toContain("Installed");
    vi.advanceTimersByTime(CONFIRMATION_DURATION - 1);
    expect(account.textContent).toContain("Installed");
    vi.advanceTimersByTime(1);
    expect(account.textContent).toBe("");
    restart();
    mountAccount();
    expect(account.textContent).toBe("");
    mountHome();
    vi.advanceTimersByTime(BANNER_DELAY + 1);
    expect(home.textContent).toBe("");
  });

  it("confirms standalone mode on a subsequent launch", () => {
    media.matches = true;
    restart();
    mountAccount();
    expect(account.textContent).toContain("Installed");
    mountHome();
    vi.advanceTimersByTime(BANNER_DELAY + 1);
    expect(home.textContent).toBe("");
  });

  it("recognizes iOS standalone mode on launch", () => {
    Object.defineProperty(navigator, "standalone", {
      configurable: true,
      value: true,
    });
    try {
      restart();
      mountAccount();
      expect(account.textContent).toContain("Installed");
    } finally {
      Reflect.deleteProperty(navigator, "standalone");
    }
  });

  it("stops counting while the page is suspended", () => {
    mountHome();
    vi.advanceTimersByTime(30_000);
    window.dispatchEvent(new Event("pagehide"));
    vi.advanceTimersByTime(120_000);
    window.dispatchEvent(new Event("pageshow"));
    vi.advanceTimersByTime(30_001);
    expect(home.textContent).toContain("Install Campus Share");
  });

  it("offers instructions when no native prompt is available", () => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    mountAccount();
    account.querySelector<HTMLButtonElement>("[data-install-action]")!.click();
    expect(
      document.querySelector(".install-instructions")?.textContent,
    ).toContain("Install Campus Share");
    document.querySelector(".install-instructions")?.remove();
    expect(account.textContent).toContain("Install Campus Share");
  });

  it("does not extend the confirmation on reload or repeated installation events", () => {
    mountAccount();
    window.dispatchEvent(new Event("appinstalled"));
    vi.advanceTimersByTime(120_000);
    restart();
    mountAccount();
    window.dispatchEvent(new Event("appinstalled"));
    vi.advanceTimersByTime(180_000);
    expect(account.textContent).toBe("");
  });

  it("only creates slots for signed-in home and account pages", () => {
    expect(installationSlot("home", false)).toBe("");
    expect(installationSlot("marketplace", true)).toBe("");
    expect(installationSlot("account", true)).toContain(
      'data-install-slot="account"',
    );
  });
});
