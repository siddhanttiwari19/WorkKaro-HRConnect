import { Router } from "express";
import { allow } from "../middleware";
import { Announcement, Attendance, Goal, Leave, Performance, Recognition, User, AuditLog } from "../models";
import { dayKey } from "../utils";
const mAgo = (n: number) => { const d = new Date(); d.setMonth(d.getMonth() - n); return d; };
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);
export const dashboard = Router();
dashboard.get("/", async (req: any, res) => {
  const me = req.user.id, since = dayKey(new Date(Date.now() - 30 * 864e5));
  if (req.user.role === "Employee") {
    const [u, att, pending, perf, goals, recent, events] = await Promise.all([User.findById(me).select("name designation department leaveBalance").populate("department", "name").lean(), Attendance.find({ employee: me, date: { $gte: since } }).lean(),
      Leave.countDocuments({ employee: me, status: "Pending" }), Performance.find({ employee: me, rating: { $exists: true } }).sort({ createdAt: -1 }).limit(1).lean(), Goal.find({ employee: me }).lean(),
      AuditLog.find({ user: me }).sort({ createdAt: -1 }).limit(6).select("action createdAt").lean(), Announcement.find({ eventDate: { $gte: new Date() } }).sort({ eventDate: 1 }).limit(5).select("title eventDate category").lean()]);
    const c = (s: string) => att.filter((a: any) => a.status === s).length, worked = att.length - c("Absent");
    return res.json({ user: u, attendance: { percentage: pct(worked, att.length), present: c("Present"), late: c("Late"), absent: c("Absent"), wfh: c("WFH") }, pendingLeaves: pending, performanceScore: (perf[0] as any)?.rating ?? null, goals, recent, events });
  }
  const [total, active, newHires, onLeave, att, leaves, perf] = await Promise.all([User.countDocuments(), User.countDocuments({ status: "Active" }), User.countDocuments({ joiningDate: { $gte: mAgo(1) } }),
    Leave.countDocuments({ status: "Approved", startDate: { $lte: new Date() }, endDate: { $gte: new Date() } }), Attendance.find({ date: { $gte: since } }).lean(), Leave.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]), Performance.find({ rating: { $exists: true } }).populate("employee", "name").lean()]);
  const worked = att.filter((a: any) => a.status !== "Absent").length, avg = perf.length ? perf.reduce((s: number, p: any) => s + p.rating, 0) / perf.length : 0;
  res.json({ employees: { total, active, newHires, onLeave }, attendance: { average: pct(worked, att.length), absenteeism: pct(att.filter((a: any) => a.status === "Absent").length, att.length), lateArrivals: att.filter((a: any) => a.status === "Late").length },
    leaves: Object.fromEntries(leaves.map((l: any) => [l._id, l.n])), performance: { average: +avg.toFixed(2), top: perf.filter((p: any) => p.rating >= 4.5).slice(0, 5).map((p: any) => p.employee?.name), attention: perf.filter((p: any) => p.rating <= 2.5).map((p: any) => p.employee?.name) },
    recognition: await Recognition.findOne().sort({ createdAt: -1 }).populate("employee", "name designation").lean() });
});
export const analytics = Router();
analytics.use(allow("HR", "Admin"));
analytics.get("/", async (_q, res) => {
  const since = dayKey(new Date(Date.now() - 60 * 864e5)), m = (f: string) => ({ $dateToString: { format: "%Y-%m", date: f } });
  const [dept, att, leave, perf, joins] = await Promise.all([
    User.aggregate([{ $lookup: { from: "departments", localField: "department", foreignField: "_id", as: "d" } }, { $group: { _id: { $arrayElemAt: ["$d.name", 0] }, count: { $sum: 1 } } }]),
    Attendance.aggregate([{ $match: { date: { $gte: since } } }, { $group: { _id: { week: { $substr: ["$date", 0, 7] }, status: "$status" }, count: { $sum: 1 } } }]),
    Leave.aggregate([{ $group: { _id: { month: m("$startDate"), type: "$type" }, count: { $sum: "$days" } } }, { $sort: { "_id.month": 1 } }]),
    Performance.aggregate([{ $match: { rating: { $exists: true } } }, { $group: { _id: "$rating", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    User.aggregate([{ $group: { _id: m("$joiningDate"), count: { $sum: 1 } } }, { $sort: { _id: 1 } }])]);
  res.json({ departmentDistribution: dept, attendanceTrend: att, leaveTrend: leave, performanceDistribution: perf, joiningTrend: joins });
});
analytics.get("/insights", async (_q, res) => { // recommendations, not judgments
  const out: string[] = [], d = (n: number) => dayKey(new Date(Date.now() - n * 864e5));
  const rate = async (from: string, to: string) => { const a: any[] = await Attendance.find({ date: { $gte: from, $lt: to } }).populate("employee", "department").lean(); return a; };
  const [cur, prev] = await Promise.all([rate(d(30), d(0)), rate(d(60), d(30))]), p = (a: any[]) => pct(a.filter(x => x.status !== "Absent").length, a.length);
  if (prev.length && p(cur) < p(prev) - 2) out.push(`Overall attendance may have dropped about ${(p(prev) - p(cur)).toFixed(1)}% compared to last month.`);
  const low: any[] = await Performance.find({ rating: { $lte: 2.5 } }).lean(); if (low.length) out.push(`${low.length} employee(s) may benefit from a performance check-in.`);
  const pend = await Leave.countDocuments({ status: "Pending" }); if (pend) out.push(`${pend} leave request(s) are waiting for review.`);
  res.json(out.length ? out : ["No notable changes detected this month."]);
});
