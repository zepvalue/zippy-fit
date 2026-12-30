import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.hourly("close finished duo days", { minuteUTC: 1 }, internal.days.closeDays, {});

export default crons;
