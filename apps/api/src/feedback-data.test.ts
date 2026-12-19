import { describe, expect, it } from "vitest";
import {
  feedbackInput,
  feedbackServices,
  feedbackTypes,
} from "./feedback-data.js";

const base = {
  type: "general",
  message: "Useful feedback",
  service: "account",
};
const id = "123e4567-e89b-42d3-a456-426614174000";

describe("feedback data", () => {
  it("accepts each category and optional ratings", () => {
    for (const type of feedbackTypes)
      expect(feedbackInput.safeParse({ ...base, type }).success).toBe(true);
    for (let rating = 1; rating <= 5; rating++)
      expect(feedbackInput.parse({ ...base, rating }).rating).toBe(rating);
    expect(feedbackInput.parse(base).rating).toBeNull();
    for (const rating of [0, 6, 1.5, "3"])
      expect(feedbackInput.safeParse({ ...base, rating }).success).toBe(false);
  });
  it("checks message length and whitespace", () => {
    expect(feedbackInput.parse({ ...base, message: "  hello  " }).message).toBe(
      "hello",
    );
    expect(feedbackInput.safeParse({ ...base, message: " " }).success).toBe(
      false,
    );
    expect(
      feedbackInput.safeParse({ ...base, message: "a".repeat(2000) }).success,
    ).toBe(true);
    expect(
      feedbackInput.safeParse({ ...base, message: "a".repeat(2001) }).success,
    ).toBe(false);
    expect(
      feedbackInput.safeParse({ ...base, message: " ".repeat(2000) + "a" }).success,
    ).toBe(false);
  });
  it("checks service and related item combinations", () => {
    for (const service of feedbackServices)
      expect(feedbackInput.safeParse({ ...base, service }).success).toBe(true);
    expect(
      feedbackInput.safeParse({ ...base, service: "unknown" }).success,
    ).toBe(false);
    expect(
      feedbackInput.safeParse({
        ...base,
        service: "marketplace",
        relatedEntityType: "listing",
        relatedEntityId: id,
      }).success,
    ).toBe(true);
    expect(
      feedbackInput.safeParse({
        ...base,
        service: "lost_found",
        relatedEntityType: "found_report",
        relatedEntityId: id,
      }).success,
    ).toBe(true);
    expect(
      feedbackInput.safeParse({
        ...base,
        relatedEntityType: "listing",
        relatedEntityId: id,
      }).success,
    ).toBe(false);
    expect(
      feedbackInput.safeParse({
        ...base,
        service: "marketplace",
        relatedEntityType: "listing",
      }).success,
    ).toBe(false);
  });
});
