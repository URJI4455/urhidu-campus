// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { bindFeedback, feedbackButton } from "./feedback-ui";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock("./api", () => ({ api: send }));

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  send.mockReset();
  document.body.innerHTML = `<div id="feedback-host">${feedbackButton()}</div>`;
  const host = document.querySelector("#feedback-host")!;
  bindFeedback(host, {
    service: "marketplace",
    relatedEntityType: "listing",
    relatedEntityId: "item-1",
  });
  host.querySelector<HTMLButtonElement>("button")!.click();
});

describe("feedback dialog presentation", () => {
  it("preserves entries on failure and closes only after a successful response", async () => {
    const dialog = document.querySelector("dialog")!;
    const form = dialog.querySelector("form")!;
    const message = form.elements.namedItem("message") as HTMLTextAreaElement;
    (form.elements.namedItem("type") as HTMLSelectElement).value = "suggestion";
    message.value = "Please add more categories";
    send
      .mockRejectedValueOnce(new Error("Try again"))
      .mockResolvedValueOnce({});
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() =>
      expect(dialog.querySelector('[role="alert"]')?.textContent).toBe(
        "Try again",
      ),
    );
    expect(message.value).toBe("Please add more categories");
    expect(dialog.isConnected).toBe(true);
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await vi.waitFor(() => expect(dialog.open).toBe(false));
    expect(JSON.parse(send.mock.calls[1][1].body)).toMatchObject({
      type: "suggestion",
      message: "Please add more categories",
      rating: null,
      service: "marketplace",
      relatedEntityType: "listing",
      relatedEntityId: "item-1",
    });
  });

  it("rejects whitespace without sending", () => {
    const form = document.querySelector("dialog form") as HTMLFormElement;
    (form.elements.namedItem("type") as HTMLSelectElement).value = "bug";
    (form.elements.namedItem("message") as HTMLTextAreaElement).value = "   ";
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    expect(send).not.toHaveBeenCalled();
    expect(form.querySelector('[role="alert"]')?.textContent).toContain(
      "Enter a message",
    );
  });
});
