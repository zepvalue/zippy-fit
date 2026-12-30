import { defineSchema, defineTable } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { v } from "convex/values";

export default defineSchema({
    // Users (Profiles)
    ...authTables,
    users: defineTable({
        name: v.optional(v.string()),
        image: v.optional(v.string()),
        email: v.optional(v.string()),
        emailVerificationTime: v.optional(v.number()),
        phone: v.optional(v.string()),
        phoneVerificationTime: v.optional(v.number()),
        isAnonymous: v.optional(v.boolean()),
        // Custom fields
        team_id: v.optional(v.id("teams")),
        last_spot_day: v.optional(v.string()),
        last_milestone_seen: v.optional(v.number()),
    }).index("email", ["email"])
        .index("by_team_id", ["team_id"]),

    // Teams
    teams: defineTable({
        code: v.string(),
        name: v.string(),
        hearts: v.number(),
        streak: v.number(),
        last_streak_at: v.optional(v.string()), // ISO date
        freezes_available: v.number(),

        // Days are YYYY-MM-DD in the duo's own time zone.
        time_zone: v.optional(v.string()),
        closed_through: v.optional(v.string()),
        last_completed_day: v.optional(v.string()),
        last_miss: v.optional(v.object({
            day: v.string(),
            outcome: v.union(v.literal("freeze"), v.literal("heart"), v.literal("reset")),
        })),

        // Repair / Critical State
        repair_deadline: v.optional(v.string()),

        // Nudge & Spot
        last_nudge_at: v.optional(v.string()),
        nudge_from_id: v.optional(v.string()),
        spot_requester_id: v.optional(v.string()),
        spot_date: v.optional(v.string()),
    }).index("by_code", ["code"]),

    // Workouts
    workouts: defineTable({
        user_id: v.string(),
        team_id: v.id("teams"),
        is_spot_fill: v.optional(v.boolean()),
        duration_minutes: v.optional(v.number()),
        day: v.optional(v.string()),
    }).index("by_team_id", ["team_id"])
        .index("by_user_id", ["user_id"])
        .index("by_user_day", ["user_id", "day"]),

    // Challenges (Static content or daily)
    challenges: defineTable({
        text: v.string(),
        date: v.optional(v.string()), // YYYY-MM-DD or null for pool
    }).index("by_date", ["date"]),

    // User Facts (Grimoire unlocks)
    user_facts: defineTable({
        user_id: v.string(),
        fact_id: v.number(), // ID from the static list
    }).index("by_user", ["user_id", "fact_id"]),
});
