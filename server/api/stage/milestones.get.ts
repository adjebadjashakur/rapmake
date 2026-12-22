import { defineEventHandler } from "h3";
import { getStageMilestones } from "#services";

export default defineEventHandler(async () => {
  return await getStageMilestones();
});
