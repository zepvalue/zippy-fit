import { ConvexError, v } from "convex/values";
import { mutation, MutationCtx } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { completeTodayIfDone, getMembers, hasTrained, teamDay } from "./days";
import { canRequestSpot, DUO_SIZE, isValidTimeZone, MAX_HEARTS } from "./gameRules";

// Helper to generate code (simple implementation)
function generateCode(length: number = 4) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let result = "";
    for (let i = 0; i < length; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

async function unusedCode(ctx: MutationCtx): Promise<string> {
    for (;;) {
        const code = generateCode();
        const taken = await ctx.db
            .query("teams")
            .withIndex("by_code", (q) => q.eq("code", code))
            .first();
        if (!taken) return code;
    }
}

export const create = mutation({
    args: { time_zone: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            throw new Error("Unauthenticated");
        }

        // 1. Check if user is in a team
        const user = await ctx.db.get(userId);

        if (user?.team_id) {
            throw new ConvexError("You are already in a duo.");
        }

        // 2. Create Team
        const code = await unusedCode(ctx);
        const teamId = await ctx.db.insert("teams", {
            code,
            name: "Untitled Duo",
            hearts: MAX_HEARTS,
            streak: 0,
            freezes_available: 0,
            time_zone: args.time_zone && isValidTimeZone(args.time_zone) ? args.time_zone : "UTC",
        });

        // 3. Link User to Team
        await ctx.db.patch(userId, { team_id: teamId });

        return { team_id: teamId, code, message: "Team Created" };
    },
});

export const join = mutation({
    args: { code: v.string() },
    handler: async (ctx, args) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            throw new Error("Unauthenticated");
        }

        const user = await ctx.db.get(userId);
        if (user?.team_id) {
            throw new ConvexError("You are already in a duo.");
        }

        // 1. Find team
        const code = args.code.trim().toUpperCase();
        const team = await ctx.db
            .query("teams")
            .withIndex("by_code", (q) => q.eq("code", code))
            .unique();

        if (!team) {
            throw new ConvexError("We can't find that invite code.");
        }
        if ((await getMembers(ctx, team._id)).length >= DUO_SIZE) {
            throw new ConvexError("That duo is already full.");
        }

        // 2. Join
        await ctx.db.patch(userId, { team_id: team._id });

        // 3. Cleanup old nudges. The first day that can cost a heart is tomorrow.
        await ctx.db.patch(team._id, {
            last_nudge_at: undefined,
            nudge_from_id: undefined,
            closed_through: teamDay(team),
        });

        return { team_id: team._id, code, message: "Joined successfully" };
    }
});

export const spot = mutation({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) throw new Error("Unauthenticated");

        const user = await ctx.db.get(userId);
        if (!user?.team_id) throw new Error("No team found");

        const team = await ctx.db.get(user.team_id);
        if (!team) throw new Error("No team found");
        if ((await getMembers(ctx, team._id)).length < DUO_SIZE) {
            throw new ConvexError("You need a partner to ask for a spot.");
        }

        const today = teamDay(team);
        if (await hasTrained(ctx, userId, today)) {
            throw new ConvexError("You have already trained today.");
        }
        if (team.spot_date === today && team.spot_requester_id !== userId) {
            throw new ConvexError("Your partner has already asked for a spot today.");
        }
        if (!canRequestSpot(user.last_spot_day, today)) {
            throw new ConvexError("You can ask for one spot every 7 days.");
        }

        await ctx.db.patch(userId, { last_spot_day: today });
        await ctx.db.patch(team._id, { spot_requester_id: userId, spot_date: today });
        await completeTodayIfDone(ctx, team._id);

        return { message: "Spot requested" };
    }
});

// Duos made before time zones were stored get one from the first phone that opens the app.
export const ensureTimeZone = mutation({
    args: { time_zone: v.string() },
    handler: async (ctx, args) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) throw new Error("Unauthenticated");

        const user = await ctx.db.get(userId);
        const team = user?.team_id ? await ctx.db.get(user.team_id) : null;
        if (!team || team.time_zone || !isValidTimeZone(args.time_zone)) return;

        await ctx.db.patch(team._id, { time_zone: args.time_zone });
    }
});

export const nudge = mutation({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) throw new Error("Unauthenticated");

        const user = await ctx.db.get(userId);
        if (!user?.team_id) throw new Error("No team found");

        await ctx.db.patch(user.team_id, {
            last_nudge_at: new Date().toISOString(),
            nudge_from_id: userId,
        });

        // In a real app, this would trigger a push notification via internal action
        return { message: "Nudge sent!" };
    }
});
