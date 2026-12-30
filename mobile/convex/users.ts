import { mutation, query, MutationCtx } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { Id } from "./_generated/dataModel";
import { milestoneReached } from "./gameRules";

// Workout rows are shared duo history, not personal records — `workouts.history` renders
// them for BOTH members. Hard-deleting a leaver's rows would rewrite their partner's
// JourneyMap and streak, so we sever the personal link instead and keep the entry.
export const DELETED_USER_ID = "__deleted__";

export const store = mutation({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (userId !== null) {
            // If we needed to update custom fields on the user record during 
            // the initial login sync, we could do it here
            return userId;
        }
        return null;
    },
});

// Permanently deletes the signed-in user's account. Required by App Store Review
// Guideline 5.1.1(v) for any app that offers account creation.
export const deleteAccount = mutation({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            throw new Error("Unauthenticated");
        }

        const user = await ctx.db.get(userId);
        const teamId = user?.team_id;

        // Personal data: grimoire unlocks belong to this user alone.
        const facts = await ctx.db
            .query("user_facts")
            .withIndex("by_user", (q) => q.eq("user_id", userId))
            .collect();
        for (const fact of facts) {
            await ctx.db.delete(fact._id);
        }

        // Shared data: keep the entry, drop the personal link.
        const workouts = await ctx.db
            .query("workouts")
            .withIndex("by_user_id", (q) => q.eq("user_id", userId))
            .collect();
        for (const workout of workouts) {
            await ctx.db.patch(workout._id, { user_id: DELETED_USER_ID });
        }

        // Team pointers that name this user would otherwise dangle.
        if (teamId) {
            const team = await ctx.db.get(teamId);
            if (team) {
                const patch: {
                    nudge_from_id?: undefined;
                    last_nudge_at?: undefined;
                    spot_requester_id?: undefined;
                    spot_date?: undefined;
                } = {};
                if (team.nudge_from_id === userId) {
                    patch.nudge_from_id = undefined;
                    patch.last_nudge_at = undefined;
                }
                if (team.spot_requester_id === userId) {
                    patch.spot_requester_id = undefined;
                    patch.spot_date = undefined;
                }
                if (Object.keys(patch).length > 0) {
                    await ctx.db.patch(teamId, patch);
                }
            }
        }

        // Auth rows must go, or the credentials still authenticate and the account is
        // only cosmetically deleted. Refresh tokens hang off sessions, codes off accounts.
        const sessions = await ctx.db
            .query("authSessions")
            .withIndex("userId", (q) => q.eq("userId", userId))
            .collect();
        for (const session of sessions) {
            const tokens = await ctx.db
                .query("authRefreshTokens")
                .withIndex("sessionId", (q) => q.eq("sessionId", session._id))
                .collect();
            for (const token of tokens) {
                await ctx.db.delete(token._id);
            }
            await ctx.db.delete(session._id);
        }

        const accounts = await ctx.db
            .query("authAccounts")
            .withIndex("userIdAndProvider", (q) => q.eq("userId", userId))
            .collect();
        for (const account of accounts) {
            const codes = await ctx.db
                .query("authVerificationCodes")
                .withIndex("accountId", (q) => q.eq("accountId", account._id))
                .collect();
            for (const code of codes) {
                await ctx.db.delete(code._id);
            }
            await ctx.db.delete(account._id);
        }

        await ctx.db.delete(userId);

        // Deleted last so the membership count excludes this user.
        if (teamId) {
            await deleteTeamIfEmpty(ctx, teamId);
        }

        return { success: true };
    },
});

async function deleteTeamIfEmpty(
    ctx: MutationCtx,
    teamId: Id<"teams">
): Promise<void> {
    const remaining = await ctx.db
        .query("users")
        .withIndex("by_team_id", (q) => q.eq("team_id", teamId))
        .collect();
    if (remaining.length > 0) {
        return;
    }

    // No member can ever read these again — anonymized or not, they're orphans.
    const orphaned = await ctx.db
        .query("workouts")
        .withIndex("by_team_id", (q) => q.eq("team_id", teamId))
        .collect();
    for (const workout of orphaned) {
        await ctx.db.delete(workout._id);
    }

    await ctx.db.delete(teamId);
}

// Takes no value from the phone: the server knows the streak.
export const seeMilestone = mutation({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            throw new Error("Unauthenticated");
        }

        const user = await ctx.db.get(userId);
        const team = user?.team_id ? await ctx.db.get(user.team_id) : null;
        if (!user || !team) return null;

        const reached = milestoneReached(team.streak);
        if (reached > (user.last_milestone_seen ?? 0)) {
            await ctx.db.patch(userId, { last_milestone_seen: reached });
        }
        return null;
    },
});

export const current = query({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (userId === null) {
            return null;
        }
        return await ctx.db.get(userId);
    },
});
