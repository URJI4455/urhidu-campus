import { z } from "zod";

export const feedbackTypes = ["bug", "suggestion", "ux", "general"] as const;
export const feedbackServices = [
  "home",
  "marketplace",
  "lost_found",
  "account",
  "notifications",
  "profile",
] as const;
export const feedbackEntityTypes = [
  "listing",
  "lost_report",
  "found_report",
] as const;

export const feedbackInput = z
  .object({
    type: z.enum(feedbackTypes),
    message: z.string().max(2000).trim().min(1),
    rating: z.number().int().min(1).max(5).nullable().optional().default(null),
    service: z.enum(feedbackServices),
    relatedEntityType: z
      .enum(feedbackEntityTypes)
      .nullable()
      .optional()
      .default(null),
    relatedEntityId: z.string().uuid().nullable().optional().default(null),
  })
  .superRefine((value, ctx) => {
    const { relatedEntityType: type, relatedEntityId: id, service } = value;
    if (Boolean(type) !== Boolean(id)) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedEntityId"],
        message: "Provide both related item fields or neither.",
      });
    }
    if (
      type &&
      !(
        (type === "listing" && service === "marketplace") ||
        ((type === "lost_report" || type === "found_report") &&
          service === "lost_found")
      )
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["relatedEntityType"],
        message: "The item type does not match the service.",
      });
    }
  });

export type FeedbackInput = z.infer<typeof feedbackInput>;
