import { z } from "zod";

export const landingButtons = [
  "login",
  "get_started",
  "explore",
  "learn_more",
  "final_get_started",
] as const;
export const landingEventSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("visit"),
    visitorId: z.string().uuid(),
    visitId: z.string().uuid(),
  }),
  z.object({
    type: z.literal("click"),
    visitorId: z.string().uuid(),
    visitId: z.string().uuid(),
    eventId: z.string().uuid(),
    button: z.enum(landingButtons),
  }),
]);
export type LandingEvent = z.infer<typeof landingEventSchema>;
