import { Router } from "express";
import { Attendance, Goal, Leave, Performance, User } from "../models";
import { dayKey } from "../utils";
const r = Router();
const POLICY = "Leave policy: 8 casual, 6 sick, 10 earned days per year. Apply under Leave Management; manager/HR approval required. Sick leave over 2 days needs a medical note. Required documents: ID proof, offer letter, certificates. Company holidays are listed under Announcements.";
r.post("/chat", async (req: any, res) => {
  const q = String(req.body.message || "").slice(0, 500); if (!q) return res.status(400).json({ message: "Please type a question" });
  // Context is always the signed-in user's own data only
  const [u, pend, nextRev, goals, today]: any[] = await Promise.all([User.findById(req.user.id).select("name leaveBalance designation").lean(), Leave.countDocuments({ employee: req.user.id, status: "Pending" }),
    Performance.findOne({ employee: req.user.id, nextReviewDate: { $gte: new Date() } }).sort({ nextReviewDate: 1 }).lean(), Goal.find({ employee: req.user.id }).select("title progress").lean(), Attendance.findOne({ employee: req.user.id, date: dayKey() }).lean()]);
  const b = u.leaveBalance, ctx = `Employee: ${u.name} (${u.designation}). Leave balance: casual ${b.casual}, sick ${b.sick}, earned ${b.earned}. Pending leave requests: ${pend}. Next review: ${nextRev?.nextReviewDate?.toDateString() || "not scheduled"}. Goals: ${goals.map((g: any) => `${g.title} ${g.progress}%`).join("; ") || "none"}. Today's attendance: ${today?.status || "not marked"}. ${POLICY}`;
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const a = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: process.env.AI_MODEL || "claude-sonnet-4-6", max_tokens: 400, system: `You are HR Connect AI, a friendly HR assistant. Answer only from this context about the signed-in employee and company policy. Never reveal other employees' data. If unsure, say so and suggest contacting HR.\n${ctx}`, messages: [{ role: "user", content: q }] }) });
      const j: any = await a.json(); if (a.ok) return res.json({ reply: j.content?.[0]?.text });
    } catch { /* fall through to rules */ }
  }
  const t = q.toLowerCase(), total = b.casual + b.sick + b.earned;
  const reply = /how many|balance|remaining/.test(t) && /leave/.test(t) ? `You have ${total} leave days left: ${b.casual} casual, ${b.sick} sick and ${b.earned} earned.`
    : /apply|sick/.test(t) ? "Open Leave Management, tap Apply, pick the leave type and dates, add a reason and submit. Sick leave over 2 days needs a medical note."
    : /polic/.test(t) ? POLICY : /review/.test(t) ? `Your next performance review: ${nextRev?.nextReviewDate?.toDateString() || "not scheduled yet"}.`
    : /document/.test(t) ? "Typically required: ID proof, offer letter and certificates. HR can upload them under Documents." : /holiday/.test(t) ? "Company holidays are posted under Announcements."
    : /profile/.test(t) ? "Open My Profile, edit your details and save." : "I can help with leave balance, leave policy, documents, holidays, reviews and profile updates.";
  res.json({ reply });
});
export default r;
