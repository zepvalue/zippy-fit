import { query } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";
import { getMembers, hasTrained, teamDay } from "./days";
import { addDays, canRequestSpot, localDay, MAX_HEARTS, milestoneReached } from "./gameRules";

export const get = query({
    args: {},
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) {
            return null;
        }

        const user = await ctx.db.get(userId);
        if (!user) return null;

        const team = user.team_id ? await ctx.db.get(user.team_id) : null;
        if (!team) {
            return {
                has_team: false,
                team_id: user.team_id ?? null,
                team_name: null,
                code: null,
                member_count: 1,
                hearts: MAX_HEARTS,
                streak: 0,
                freezes_available: 0,
                status: "AT_RISK" as const,
                user_completed_today: false,
                partner_completed_today: false,
                spot_requested_by: null,
                can_request_spot: false,
                last_miss: null,
                needs_time_zone: false,
                nudged_by_partner: false,
                milestone_to_show: null,
                today: localDay(Date.now(), "UTC"),
            };
        }

        const today = teamDay(team);
        const members = await getMembers(ctx, team._id);
        const partner = members.find((m) => m._id !== userId);
        const userDone = await hasTrained(ctx, userId, today);
        const partnerDone = partner ? await hasTrained(ctx, partner._id, today) : false;

        const reached = milestoneReached(team.streak);

        const spotIsOpen = team.spot_date === today && team.spot_requester_id !== undefined;
        const spotRequestedBy = !spotIsOpen
            ? null
            : team.spot_requester_id === userId ? "me" as const : "partner" as const;

        return {
            has_team: true,
            team_id: team._id,
            team_name: team.name,
            code: team.code,
            member_count: members.length,
            hearts: team.hearts,
            streak: team.streak,
            freezes_available: team.freezes_available,
            status: team.last_completed_day === today ? "SAFE" as const : "AT_RISK" as const,
            user_completed_today: userDone,
            partner_completed_today: partnerDone,
            spot_requested_by: spotRequestedBy,
            can_request_spot:
                partner !== undefined && !userDone && !spotIsOpen && canRequestSpot(user.last_spot_day, today),
            last_miss: team.last_miss?.day === addDays(today, -1) ? team.last_miss : null,
            needs_time_zone: team.time_zone === undefined,
            nudged_by_partner:
                partner !== undefined &&
                team.nudge_from_id === partner._id &&
                team.last_nudge_at !== undefined &&
                localDay(Date.parse(team.last_nudge_at), team.time_zone ?? "UTC") === today,
            milestone_to_show: reached > (user.last_milestone_seen ?? 0) ? reached : null,
            today,
        };
    },
});
