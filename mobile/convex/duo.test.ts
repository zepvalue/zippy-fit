/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import schema from "./schema";
import { api, internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";

const modules = import.meta.glob("./**/*.ts");
const NEW_YORK = "America/New_York";
const noonInNewYork = (day: string) => new Date(`${day}T17:00:00Z`);

type Backend = ReturnType<typeof convexTest>;

async function addUser(t: Backend, name: string) {
  const userId = await t.run((ctx) => ctx.db.insert("users", { name }));
  return { userId, as: t.withIdentity({ subject: userId }) };
}

async function makeDuo(t: Backend, score: Partial<Doc<"teams">> = {}) {
  const ana = await addUser(t, "Ana");
  const ben = await addUser(t, "Ben");
  const { team_id: teamId, code } = await ana.as.mutation(api.teams.create, { time_zone: NEW_YORK });
  await ben.as.mutation(api.teams.join, { code });
  await t.run((ctx) => ctx.db.patch(teamId, score));
  return { ana, ben, teamId, code };
}

const getTeam = async (t: Backend, id: Id<"teams">) => (await t.run((ctx) => ctx.db.get(id)))!;
const closeDays = (t: Backend) => t.mutation(internal.days.closeDays, {});
const train = { duration_minutes: 30 };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(noonInNewYork("2026-01-10"));
});
afterEach(() => vi.useRealTimers());

describe("joining a duo", () => {
  test("refuses a third person", async () => {
    const t = convexTest(schema, modules);
    const { code } = await makeDuo(t);
    const cy = await addUser(t, "Cy");
    await expect(cy.as.mutation(api.teams.join, { code })).rejects.toThrow(/full/);
  });

  test("refuses someone who is already in a duo", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t);
    const cy = await addUser(t, "Cy");
    const other = await cy.as.mutation(api.teams.create, {});
    await expect(ana.as.mutation(api.teams.join, { code: other.code })).rejects.toThrow(/already/);
  });

  test("accepts a code with spaces and lower case", async () => {
    const t = convexTest(schema, modules);
    const ana = await addUser(t, "Ana");
    const ben = await addUser(t, "Ben");
    const { code, team_id } = await ana.as.mutation(api.teams.create, {});
    const joined = await ben.as.mutation(api.teams.join, { code: ` ${code.toLowerCase()} ` });
    expect(joined.team_id).toBe(team_id);
  });

  test("falls back to UTC when the phone sends an unknown time zone", async () => {
    const t = convexTest(schema, modules);
    const ana = await addUser(t, "Ana");
    const { team_id } = await ana.as.mutation(api.teams.create, { time_zone: "Mars/Olympus" });
    expect((await getTeam(t, team_id)).time_zone).toBe("UTC");
  });
});

test("an older duo without a time zone gets one, and it cannot be replaced", async () => {
  const t = convexTest(schema, modules);
  const { ana, ben, teamId } = await makeDuo(t, { time_zone: undefined });
  await ana.as.mutation(api.teams.ensureTimeZone, { time_zone: "Europe/Paris" });
  await ben.as.mutation(api.teams.ensureTimeZone, { time_zone: "Asia/Tokyo" });
  expect((await getTeam(t, teamId)).time_zone).toBe("Europe/Paris");
});

describe("logging workouts", () => {
  test("the streak grows once, when both have trained", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t);
    await ana.as.mutation(api.workouts.log, train);
    expect((await getTeam(t, teamId)).streak).toBe(0);
    await ben.as.mutation(api.workouts.log, train);
    expect((await getTeam(t, teamId)).streak).toBe(1);
  });

  test("a second workout on the same day is not counted", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t);
    await ana.as.mutation(api.workouts.log, train);
    await ben.as.mutation(api.workouts.log, train);
    const again = await ana.as.mutation(api.workouts.log, train);
    expect(again.already_logged).toBe(true);
    expect((await getTeam(t, teamId)).streak).toBe(1);
    expect(await t.run((ctx) => ctx.db.query("workouts").collect())).toHaveLength(2);
  });

  test("late evening and next morning are different duo days", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t);
    vi.setSystemTime(new Date("2026-01-11T04:30:00Z"));
    await ana.as.mutation(api.workouts.log, train);
    vi.setSystemTime(new Date("2026-01-11T05:30:00Z"));
    await ben.as.mutation(api.workouts.log, train);
    expect((await getTeam(t, teamId)).streak).toBe(0);
  });

  test("one person alone saves workouts but has no streak", async () => {
    const t = convexTest(schema, modules);
    const ana = await addUser(t, "Ana");
    const { team_id } = await ana.as.mutation(api.teams.create, { time_zone: NEW_YORK });
    await ana.as.mutation(api.workouts.log, train);
    expect((await getTeam(t, team_id)).streak).toBe(0);
    expect(await ana.as.query(api.workouts.history, {})).toHaveLength(1);
  });

  test.each([0, -5, 1.5, 1441])("rejects a duration of %s minutes", async (duration_minutes) => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t);
    await expect(ana.as.mutation(api.workouts.log, { duration_minutes })).rejects.toThrow(/duration/i);
  });

  test("history covers a full month for two people", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    for (let day = 1; day <= 31; day++) {
      vi.setSystemTime(noonInNewYork(`2026-03-${String(day).padStart(2, "0")}`));
      await ana.as.mutation(api.workouts.log, train);
      await ben.as.mutation(api.workouts.log, train);
    }
    const days = (await ana.as.query(api.workouts.history, {})).map((w) => w.date);
    expect(days).toContain("2026-03-01");
  });
});

describe("the journey map", () => {
  test("marks a day complete only when both have trained", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.workouts.log, train);
    expect(await ana.as.query(api.workouts.history, {})).toEqual([{ date: "2026-01-10", complete: false }]);
    await ben.as.mutation(api.workouts.log, train);
    expect(await ana.as.query(api.workouts.history, {})).toEqual([{ date: "2026-01-10", complete: true }]);
  });

  test("marks a day saved by a spot as complete", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.teams.spot, {});
    await ben.as.mutation(api.workouts.log, train);
    expect(await ana.as.query(api.workouts.history, {})).toEqual([{ date: "2026-01-10", complete: true }]);
  });

  test("uses the duo's day as today", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t);
    vi.setSystemTime(new Date("2026-01-11T04:30:00Z"));
    expect((await ana.as.query(api.dashboard.get, {}))!.today).toBe("2026-01-10");
  });
});

describe("closing days", () => {
  test("a missed day costs one heart, only once", async () => {
    const t = convexTest(schema, modules);
    const { teamId } = await makeDuo(t, { streak: 5 });
    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await closeDays(t);
    await closeDays(t);
    expect(await getTeam(t, teamId)).toMatchObject({
      streak: 5,
      hearts: 2,
      last_miss: { day: "2026-01-11", outcome: "heart" },
    });
  });

  test("a completed day costs nothing", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t, { streak: 5 });
    vi.setSystemTime(noonInNewYork("2026-01-11"));
    await ana.as.mutation(api.workouts.log, train);
    await ben.as.mutation(api.workouts.log, train);
    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await closeDays(t);
    expect(await getTeam(t, teamId)).toMatchObject({ streak: 6, hearts: 3 });
  });

  test("does not close the day before the duo's midnight", async () => {
    const t = convexTest(schema, modules);
    const { teamId } = await makeDuo(t, { streak: 5 });
    vi.setSystemTime(new Date("2026-01-12T04:59:00Z"));
    await closeDays(t);
    expect((await getTeam(t, teamId)).hearts).toBe(3);
  });

  test("a late log settles missed days before it counts", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t, { streak: 5, hearts: 1 });
    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await ana.as.mutation(api.workouts.log, train);
    await ben.as.mutation(api.workouts.log, train);
    expect(await getTeam(t, teamId)).toMatchObject({ streak: 1, hearts: 3 });
  });

  test("pauses while one member is missing, and restarts without a penalty", async () => {
    const t = convexTest(schema, modules);
    const { ben, teamId, code } = await makeDuo(t, { streak: 5 });
    await ben.as.mutation(api.users.deleteAccount, {});
    vi.setSystemTime(noonInNewYork("2026-01-20"));
    const cy = await addUser(t, "Cy");
    await cy.as.mutation(api.teams.join, { code });
    await closeDays(t);
    expect(await getTeam(t, teamId)).toMatchObject({ streak: 5, hearts: 3 });
  });

  test("an existing duo gets no penalty for days before this update", async () => {
    const t = convexTest(schema, modules);
    const { teamId } = await makeDuo(t, { streak: 5, closed_through: undefined });
    vi.setSystemTime(noonInNewYork("2026-02-20"));
    await closeDays(t);
    expect(await getTeam(t, teamId)).toMatchObject({ streak: 5, hearts: 3 });
  });

  test("reaches every duo when there is more than one batch", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    const lastTeam = await t.run(async (ctx) => {
      let id!: Id<"teams">;
      for (let i = 0; i < 101; i++) {
        id = await ctx.db.insert("teams", {
          code: `T${i}`, name: "Duo", hearts: 3, streak: 5, freezes_available: 0,
          time_zone: NEW_YORK, closed_through: "2026-01-10",
        });
      }
      await ctx.db.patch(ana.userId, { team_id: id });
      await ctx.db.patch(ben.userId, { team_id: id });
      return id;
    });
    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await closeDays(t);
    await new Promise((resolve) => setTimeout(resolve, 0));
    await t.finishInProgressScheduledFunctions();
    expect((await getTeam(t, lastTeam)).hearts).toBe(2);
  });
});

describe("spots", () => {
  test("the partner's workout counts for both", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t);
    await ana.as.mutation(api.teams.spot, {});
    expect((await getTeam(t, teamId)).streak).toBe(0);
    await ben.as.mutation(api.workouts.log, train);
    expect((await getTeam(t, teamId)).streak).toBe(1);
  });

  test("counts at once when the partner has already trained", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t);
    await ben.as.mutation(api.workouts.log, train);
    await ana.as.mutation(api.teams.spot, {});
    expect((await getTeam(t, teamId)).streak).toBe(1);
  });

  test("allows one request per person in 7 days", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t);
    await ana.as.mutation(api.teams.spot, {});
    vi.setSystemTime(noonInNewYork("2026-01-16"));
    await expect(ana.as.mutation(api.teams.spot, {})).rejects.toThrow(/7 days/);
    vi.setSystemTime(noonInNewYork("2026-01-17"));
    await ana.as.mutation(api.teams.spot, {});
  });

  test("both partners cannot ask on the same day", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.teams.spot, {});
    await expect(ben.as.mutation(api.teams.spot, {})).rejects.toThrow(/partner/);
  });

  test("needs a partner", async () => {
    const t = convexTest(schema, modules);
    const ana = await addUser(t, "Ana");
    await ana.as.mutation(api.teams.create, {});
    await expect(ana.as.mutation(api.teams.spot, {})).rejects.toThrow(/partner/);
  });

  test("is refused after you have trained", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t);
    await ana.as.mutation(api.workouts.log, train);
    await expect(ana.as.mutation(api.teams.spot, {})).rejects.toThrow(/already trained/);
  });
});

describe("dashboard", () => {
  test("shows the real number of members", async () => {
    const t = convexTest(schema, modules);
    const ana = await addUser(t, "Ana");
    await ana.as.mutation(api.teams.create, {});
    expect((await ana.as.query(api.dashboard.get, {}))!.member_count).toBe(1);
  });

  test("is at risk until the day is complete", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.workouts.log, train);
    expect(await ana.as.query(api.dashboard.get, {})).toMatchObject({
      status: "AT_RISK", user_completed_today: true, partner_completed_today: false,
    });
    await ben.as.mutation(api.workouts.log, train);
    expect((await ana.as.query(api.dashboard.get, {}))!.status).toBe("SAFE");
  });

  test("tells each person who asked for a spot", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.teams.spot, {});
    expect(await ana.as.query(api.dashboard.get, {})).toMatchObject({ spot_requested_by: "me", can_request_spot: false });
    expect(await ben.as.query(api.dashboard.get, {})).toMatchObject({ spot_requested_by: "partner", can_request_spot: false });
  });

  test("tells only the partner about a nudge, and only that day", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t);
    await ana.as.mutation(api.teams.nudge, {});
    expect((await ben.as.query(api.dashboard.get, {}))!.nudged_by_partner).toBe(true);
    expect((await ana.as.query(api.dashboard.get, {}))!.nudged_by_partner).toBe(false);
    vi.setSystemTime(noonInNewYork("2026-01-11"));
    expect((await ben.as.query(api.dashboard.get, {}))!.nudged_by_partner).toBe(false);
  });

  test("reports a miss only on the day after it", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t, { last_miss: { day: "2026-01-09", outcome: "heart" } });
    expect((await ana.as.query(api.dashboard.get, {}))!.last_miss).toEqual({ day: "2026-01-09", outcome: "heart" });
    vi.setSystemTime(noonInNewYork("2026-01-11"));
    expect((await ana.as.query(api.dashboard.get, {}))!.last_miss).toBeNull();
  });
});

describe("milestones", () => {
  const milestone = async (who: { as: ReturnType<Backend["withIdentity"]> }) =>
    (await who.as.query(api.dashboard.get, {}))!.milestone_to_show;

  test("each person sees a new milestone once", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben } = await makeDuo(t, { streak: 6 });
    await ana.as.mutation(api.users.seeMilestone, {});
    await ben.as.mutation(api.users.seeMilestone, {});
    expect(await milestone(ana)).toBeNull();
    await ana.as.mutation(api.workouts.log, train);
    await ben.as.mutation(api.workouts.log, train);
    expect(await milestone(ana)).toBe(7);

    await ana.as.mutation(api.users.seeMilestone, {});
    expect(await milestone(ana)).toBeNull();
    expect(await milestone(ben)).toBe(7);
  });

  test("a duo that is past a milestone sees the highest one it passed", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t, { streak: 45 });
    expect(await milestone(ana)).toBe(30);
    await ana.as.mutation(api.users.seeMilestone, {});
    expect(await milestone(ana)).toBeNull();
  });

  test("there is nothing to see before day 3", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t, { streak: 2 });
    await ana.as.mutation(api.users.seeMilestone, {});
    expect(await milestone(ana)).toBeNull();
    expect((await t.run((ctx) => ctx.db.get(ana.userId)))!.last_milestone_seen).toBeUndefined();
  });

  test("after a streak reset the milestones start again", async () => {
    const t = convexTest(schema, modules);
    const { ana, ben, teamId } = await makeDuo(t, { streak: 3, hearts: 1 });
    await ana.as.mutation(api.users.seeMilestone, {});
    await ben.as.mutation(api.users.seeMilestone, {});

    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await closeDays(t);
    expect((await getTeam(t, teamId)).streak).toBe(0);

    await t.run((ctx) => ctx.db.patch(teamId, { streak: 3 }));
    expect(await milestone(ana)).toBe(3);
    expect(await milestone(ben)).toBe(3);
  });

  test("a lost heart does not bring a seen milestone back", async () => {
    const t = convexTest(schema, modules);
    const { ana } = await makeDuo(t, { streak: 3 });
    await ana.as.mutation(api.users.seeMilestone, {});
    vi.setSystemTime(noonInNewYork("2026-01-12"));
    await closeDays(t);
    expect(await milestone(ana)).toBeNull();
  });
});
