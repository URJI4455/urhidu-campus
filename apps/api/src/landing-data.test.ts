import { describe, expect, it } from "vitest";
import { landingButtons, landingEventSchema } from "./landing-data.js";

const visitorId = "e8a0f5a0-8e45-4d19-a476-b16f7706eebb";
const visitId = "c2f0534f-7214-4863-b3e6-7a108c53e9f0";
const eventId = "f49f7df7-21e3-42ec-9fcb-320d415dadc8";
describe("landing event data", () => {
  it("accepts visits and each tracked button", () => {
    expect(
      landingEventSchema.parse({ type: "visit", visitorId, visitId }).type,
    ).toBe("visit");
    for (const button of landingButtons) {
      const event = landingEventSchema.parse({
        type: "click",
        visitorId,
        visitId,
        eventId,
        button,
      });
      expect(event.type === "click" && event.button).toBe(button);
    }
  });
  it("requires a visit identity and a recognized button", () => {
    expect(
      landingEventSchema.safeParse({ type: "visit", visitorId }).success,
    ).toBe(false);
    expect(
      landingEventSchema.safeParse({
        type: "click",
        visitorId,
        visitId,
        eventId,
        button: "other",
      }).success,
    ).toBe(false);
  });
});
