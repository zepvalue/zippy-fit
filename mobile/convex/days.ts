import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { internalMutation, MutationCtx, QueryCtx } from "./_generated/server";
import { addDays, closeMissedDay, completeDay, DUO_SIZE, isDayComplete, localDay, Score } from "./gameRules";

const TEAMS_PER_BATCH = 100;

export function teamDay(team: Doc<"teams">): string {
    return localDay(Date.now(), team.time_zone ?? "UTC");
}

export async function getMembers(ctx: QueryCtx, teamId: Id<"teams">): Promise<Doc<"users">[]> {
    return await ctx.db
        .query("users")
        .withIndex("by_team_id", (q) => q.eq("team_id", teamId))
        .collect();
}

export async function hasTrained(ctx: QueryCtx, userId: Id<"users">, day: string): Promise<boolean> {
    const workout = await ctx.db
        .query("workouts")
        .withIndex("by_user_day", (q) => q.eq("user_id", userId).eq("day", day))
        .first();
    return workout !== null;
}

const scoreOf = (team: Doc<"teams">): Score => ({
    streak: team.streak,
    hearts: team.hearts,
    freezes: team.freezes_available,
});

const scoreFields = ({ streak, hearts, freezes }: Score) => ({ streak, hearts, freezes_available: freezes });

export async function completeTodayIfDone(ctx: MutationCtx, teamId: Id<"teams">): Promise<void> {
    const team = await ctx.db.get(teamId);
    if (!team) return;

    const today = teamDay(team);
    if (team.last_completed_day === today) return;

    const members = await getMembers(ctx, teamId);
    const trained = await Promise.all(members.map((m) => hasTrained(ctx, m._id, today)));
    const complete = isDayComplete({
        memberIds: members.map((m) => m._id),
        trainedIds: members.filter((_, i) => trained[i]).map((m) => m._id),
        spotRequesterId: team.spot_date === today ? team.spot_requester_id : undefined,
    });
    if (!complete) return;

    // Record the spotted day too, so the journey map shows it as complete.
    for (const [i, member] of members.entries()) {
        if (trained[i]) continue;
        await ctx.db.insert("workouts", { user_id: member._id, team_id: teamId, day: today, is_spot_fill: true });
    }

    await ctx.db.patch(teamId, { ...scoreFields(completeDay(scoreOf(team))), last_completed_day: today });
}

function missOutcome(before: Score, after: Score): "freeze" | "heart" | "reset" {
    if (after.freezes < before.freezes) return "freeze";
    return after.streak === 0 ? "reset" : "heart";
}

// Every log closes earlier days first, so only the latest completed day can still be open here.
export async function closePastDays(ctx: MutationCtx, team: Doc<"teams">): Promise<void> {
    const yesterday = addDays(teamDay(team), -1);
    const members = await getMembers(ctx, team._id);

    if (team.closed_through === undefined || members.length < DUO_SIZE) {
        if (team.closed_through !== yesterday) {
            await ctx.db.patch(team._id, { closed_through: yesterday });
        }
        return;
    }
    if (team.closed_through >= yesterday) return;

    let score = scoreOf(team);
    let lastMiss = team.last_miss;
    for (let day = addDays(team.closed_through, 1); day <= yesterday; day = addDays(day, 1)) {
        if (day === team.last_completed_day || score.streak === 0) continue;
        const next = closeMissedDay(score);
        lastMiss = { day, outcome: missOutcome(score, next) };
        score = next;
    }
    await ctx.db.patch(team._id, { ...scoreFields(score), last_miss: lastMiss, closed_through: yesterday });

    // A new streak earns its milestones again.
    if (team.streak > 0 && score.streak === 0) {
        for (const member of members) {
            await ctx.db.patch(member._id, { last_milestone_seen: undefined });
        }
    }
}

export const closeDays = internalMutation({
    args: { cursor: v.optional(v.string()) },
    handler: async (ctx, args) => {
        const batch = await ctx.db
            .query("teams")
            .paginate({ cursor: args.cursor ?? null, numItems: TEAMS_PER_BATCH });
        for (const team of batch.page) {
            await closePastDays(ctx, team);
        }
        if (!batch.isDone) {
            await ctx.scheduler.runAfter(0, internal.days.closeDays, { cursor: batch.continueCursor });
        }
    },
});
