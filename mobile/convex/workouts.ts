import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { closePastDays, completeTodayIfDone, hasTrained, teamDay } from "./days";
import { DUO_SIZE, localDay } from "./gameRules";

const HISTORY_LIMIT = 31 * DUO_SIZE;
const MINUTES_PER_DAY = 24 * 60;

export const history = query({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            return [];
        }

        const user = await ctx.db.get(userId);
        const team = user?.team_id ? await ctx.db.get(user.team_id) : null;
        if (!team) return [];

        // Return history of workouts for the team to render the JourneyMap
        const workouts = await ctx.db.query("workouts")
            .withIndex("by_team_id", q => q.eq("team_id", team._id))
            .order("desc")
            .take(HISTORY_LIMIT);

        const peopleByDay = new Map<string, Set<string>>();
        for (const w of workouts) {
            const day = w.day ?? localDay(w._creationTime, team.time_zone ?? "UTC");
            peopleByDay.set(day, (peopleByDay.get(day) ?? new Set()).add(w.user_id));
        }
        return [...peopleByDay].map(([date, people]) => ({ date, complete: people.size >= DUO_SIZE }));
    },
});

export const log = mutation({
    args: {
        duration_minutes: v.number(),
    },
    handler: async (ctx, args) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            throw new Error("Unauthenticated");
        }

        const minutes = args.duration_minutes;
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > MINUTES_PER_DAY) {
            throw new ConvexError("Enter a duration between 1 minute and 24 hours.");
        }

        const user = await ctx.db.get(userId);
        const team = user?.team_id ? await ctx.db.get(user.team_id) : null;
        if (!team) {
            throw new Error("Not in a team");
        }

        const today = teamDay(team);
        if (await hasTrained(ctx, userId, today)) {
            return { success: true, already_logged: true };
        }
        await closePastDays(ctx, team);

        // Add workout
        const workoutId = await ctx.db.insert("workouts", {
            user_id: userId,
            team_id: team._id,
            duration_minutes: minutes,
            day: today,
            is_spot_fill: false,
        });

        await completeTodayIfDone(ctx, team._id);

        // Unlock a random fact
        const fact_id = Math.floor(Math.random() * 10) + 1;
        await ctx.db.insert("user_facts", {
            user_id: userId,
            fact_id: fact_id,
        });

        return {
            success: true,
            already_logged: false,
            workout_id: workoutId,
            new_fact_id: fact_id,
        };
    },
});
