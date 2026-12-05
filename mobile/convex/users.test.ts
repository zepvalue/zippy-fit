/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { describe, expect, test } from "vitest";
import schema from "./schema";
import { api } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { DELETED_USER_ID } from "./users";

const modules = import.meta.glob("./**/*.ts");

// Build a user with a team, workouts, grimoire facts and an auth session/account —
// i.e. every table `deleteAccount` has to reason about.
async function seedUser(
  t: ReturnType<typeof convexTest>,
  opts: { name: string; email: string; teamId?: Id<"teams"> }
) {
  return await t.run(async (ctx) => {
    const teamId =
      opts.teamId ??
      (await ctx.db.insert("teams", {
        code: "AB12",
        name: "Duo",
        hearts: 3,
        streak: 7,
        freezes_available: 1,
      }));

    const userId = await ctx.db.insert("users", {
      name: opts.name,
      email: opts.email,
      team_id: teamId,
    });

    await ctx.db.insert("workouts", {
      user_id: userId,
      team_id: teamId,
      duration_minutes: 30,
    });
    await ctx.db.insert("user_facts", { user_id: userId, fact_id: 3 });

    const sessionId = await ctx.db.insert("authSessions", {
      userId,
      expirationTime: Date.now() + 100000,
    });
    await ctx.db.insert("authRefreshTokens", {
      sessionId,
      expirationTime: Date.now() + 100000,
    });
    const accountId = await ctx.db.insert("authAccounts", {
      userId,
      provider: "password",
      providerAccountId: opts.email,
    });
    await ctx.db.insert("authVerificationCodes", {
      accountId,
      code: "123456",
      expirationTime: Date.now() + 100000,
provider: "password",
    });

    return { userId, teamId, sessionId, accountId };
  });
}

describe("deleteAccount", () => {
  test("refuses when not signed in", async () => {
    const t = convexTest(schema, modules);
    await expect(t.mutation(api.users.deleteAccount, {})).rejects.toThrow(
      /Unauthenticated/
    );
  });

  test("removes the user record", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    expect(await t.run(async (ctx) => await ctx.db.get(userId))).toBeNull();
  });

  test("deletes grimoire facts — personal data", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const facts = await t.run(async (ctx) => await ctx.db.query("user_facts").collect());
    expect(facts).toHaveLength(0);
  });

  test("anonymizes workouts rather than deleting them when a teammate remains", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });
    await seedUser(t, { name: "Ben", email: "ben@x.com", teamId });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const workouts = await t.run(async (ctx) => await ctx.db.query("workouts").collect());
    expect(workouts).toHaveLength(2);
    const anonymized = workouts.find((w) => w.user_id === DELETED_USER_ID);
    expect(anonymized).toBeDefined();
    expect(anonymized!.duration_minutes).toBe(30);
  });

  // Anonymizing exists to protect the partner. With no partner and no team, the rows are
  // unreachable by anyone — keeping them would just accumulate orphans.
  test("removes orphaned workouts when the team is deleted with the last member", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const workouts = await t.run(async (ctx) => await ctx.db.query("workouts").collect());
    expect(workouts).toHaveLength(0);
  });

  test("leaves the partner's team history intact", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });
    await seedUser(t, { name: "Ben", email: "ben@x.com", teamId });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const team = await t.run(async (ctx) => await ctx.db.get(teamId));
    expect(team).not.toBeNull();
    expect(team!.streak).toBe(7);
    expect(team!.hearts).toBe(3);

    const workouts = await t.run(async (ctx) => await ctx.db.query("workouts").collect());
    expect(workouts).toHaveLength(2);
  });

  test("deletes the team once the last member leaves", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    expect(await t.run(async (ctx) => await ctx.db.get(teamId))).toBeNull();
  });

  test("clears nudge and spot pointers naming the deleted user", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });
    await seedUser(t, { name: "Ben", email: "ben@x.com", teamId });
    await t.run(async (ctx) => {
      await ctx.db.patch(teamId, {
        nudge_from_id: userId,
        last_nudge_at: "2026-07-01T00:00:00Z",
        spot_requester_id: userId,
        spot_date: "2026-07-01",
      });
    });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const team = await t.run(async (ctx) => await ctx.db.get(teamId));
    expect(team!.nudge_from_id).toBeUndefined();
    expect(team!.last_nudge_at).toBeUndefined();
    expect(team!.spot_requester_id).toBeUndefined();
    expect(team!.spot_date).toBeUndefined();
  });

  test("leaves another member's nudge pointer alone", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });
    const ben = await seedUser(t, { name: "Ben", email: "ben@x.com", teamId });
    await t.run(async (ctx) => {
      await ctx.db.patch(teamId, { nudge_from_id: ben.userId, last_nudge_at: "2026-07-01T00:00:00Z" });
    });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const team = await t.run(async (ctx) => await ctx.db.get(teamId));
    expect(team!.nudge_from_id).toBe(ben.userId);
  });

  // Without this the credentials still authenticate and the account isn't really gone.
  test("purges auth sessions, refresh tokens, accounts and verification codes", async () => {
    const t = convexTest(schema, modules);
    const { userId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const remaining = await t.run(async (ctx) => ({
      sessions: await ctx.db.query("authSessions").collect(),
      refresh: await ctx.db.query("authRefreshTokens").collect(),
      accounts: await ctx.db.query("authAccounts").collect(),
      codes: await ctx.db.query("authVerificationCodes").collect(),
    }));

    expect(remaining.sessions).toHaveLength(0);
    expect(remaining.refresh).toHaveLength(0);
    expect(remaining.accounts).toHaveLength(0);
    expect(remaining.codes).toHaveLength(0);
  });

  test("does not touch another user's auth rows", async () => {
    const t = convexTest(schema, modules);
    const { userId, teamId } = await seedUser(t, { name: "Ana", email: "ana@x.com" });
    await seedUser(t, { name: "Ben", email: "ben@x.com", teamId });

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    const remaining = await t.run(async (ctx) => ({
      sessions: await ctx.db.query("authSessions").collect(),
      accounts: await ctx.db.query("authAccounts").collect(),
    }));
    expect(remaining.sessions).toHaveLength(1);
    expect(remaining.accounts).toHaveLength(1);
  });

  test("works for a user with no team", async () => {
    const t = convexTest(schema, modules);
    const userId = await t.run(async (ctx) =>
      await ctx.db.insert("users", { name: "Solo", email: "solo@x.com" })
    );

    await t.withIdentity({ subject: userId }).mutation(api.users.deleteAccount, {});

    expect(await t.run(async (ctx) => await ctx.db.get(userId))).toBeNull();
  });
});
