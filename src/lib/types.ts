import { z } from "zod";

export const CURRENT_USER_ID = "user_self";

export const PublicProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  age: z.number().int().min(18).max(99),
  photoUrl: z.string().min(1),
  bio: z.string().min(1),
  location: z.string().min(1),
  interests: z.array(z.string().min(1)).min(3).max(5),
});

export type PublicProfileDTO = z.infer<typeof PublicProfileSchema>;

export const SwipeActionSchema = z.enum(["like", "pass"]);
export type SwipeAction = z.infer<typeof SwipeActionSchema>;

export const SwipeRequestSchema = z.object({
  targetProfileId: z.string().trim().min(1, "targetProfileId is required"),
  action: SwipeActionSchema,
});

export type SwipeRequest = z.infer<typeof SwipeRequestSchema>;

export const MatchDTOSchema = z.object({
  id: z.string().min(1),
  matchedAt: z.string().min(1),
  profile: PublicProfileSchema,
});

export type MatchDTO = z.infer<typeof MatchDTOSchema>;

export const SwipeResponseSchema = z.object({
  matched: z.boolean(),
  match: MatchDTOSchema.optional(),
  duplicate: z.boolean().optional(),
});

export type SwipeResponse = z.infer<typeof SwipeResponseSchema>;

export const FeedResponseSchema = z.object({
  profiles: z.array(PublicProfileSchema),
  self: PublicProfileSchema,
});

export type FeedResponse = z.infer<typeof FeedResponseSchema>;

export const MatchesResponseSchema = z.object({
  matches: z.array(MatchDTOSchema),
});

export type MatchesResponse = z.infer<typeof MatchesResponseSchema>;

