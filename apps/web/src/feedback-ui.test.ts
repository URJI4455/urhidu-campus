import { describe, expect, it } from "vitest";
import { feedbackContext, feedbackRatings, feedbackTypes } from "./feedback-ui";

describe("feedback presentation context", () => {
  it("maps student pages and item details to their service", () => {
    const params = new URLSearchParams("id=item-1");
    expect(feedbackContext("listing", params)).toEqual({
      service: "marketplace",
      relatedEntityType: "listing",
      relatedEntityId: "item-1",
    });
    expect(
      feedbackContext("report-detail", params, "lost")?.relatedEntityType,
    ).toBe("lost_report");
    expect(
      feedbackContext("report-detail", params, "found")?.relatedEntityType,
    ).toBe("found_report");
    expect(
      feedbackContext("report-detail", params)?.relatedEntityId,
    ).toBeNull();
    expect(feedbackContext("account", params)?.relatedEntityId).toBeNull();
    expect(feedbackContext("admin", params)).toBeNull();
  });
  it("provides four types and five optional rating choices", () => {
    expect(feedbackTypes).toHaveLength(4);
    expect(feedbackRatings).toHaveLength(5);
  });
});
