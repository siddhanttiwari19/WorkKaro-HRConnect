import { Router } from "express";
import multer from "multer";
import path from "path";
import { allow, http } from "../middleware";
import { Announcement, Department, Document, Feedback, Goal, Message, Notification, Offboarding, Onboarding, Performance, Recognition, User, AuditLog } from "../models";
import { audit, esc, notify } from "../utils";
import { crud } from "./crud";
const emp = (req: any) => (req.user.role === "Employee" ? { employee: req.user.id } : {}), E = { path: "employee", select: "name employeeId" };
export const departments = crud(Department, { name: "Department", fields: ["name", "head", "active"], write: ["Admin"], populate: { path: "head", select: "name" } });
export const goals = crud(Goal, { name: "Goal", fields: ["employee", "title", "progress", "status", "deadline"], populate: E, scope: emp, onCreate: (req) => ({ assignedBy: req.user.id }) });
goals.put("/:id/progress", async (req: any, res) => { const g: any = await Goal.findOne({ _id: req.params.id, ...emp(req) }); if (!g) throw http(404, "Goal not found"); g.progress = Math.min(100, Math.max(0, +req.body.progress)); g.status = g.progress >= 100 ? "Completed" : g.progress > 0 ? "In Progress" : g.status; await g.save(); res.json(g); });
export const performance = crud(Performance, { name: "Performance review", fields: ["employee", "period", "selfReview", "managerReview", "strengths", "improvements", "rating", "kpi", "status", "nextReviewDate"], populate: E, filters: ["status", "employee"], scope: emp, onCreate: (req) => ({ reviewer: req.user.id }),
  after: (req, d, k) => d.status === "Completed" ? notify([d.employee], "Performance review available", "Your performance review is now available.", "performance") : null });
performance.put("/:id/self", async (req: any, res) => { const p: any = await Performance.findOne({ _id: req.params.id, employee: req.user.id }); if (!p) throw http(404, "Review not found"); p.selfReview = String(req.body.selfReview || "").slice(0, 3000); await p.save(); res.json(p); });
export const announcements = crud(Announcement, { name: "Announcement", fields: ["title", "body", "category", "priority", "eventDate"], search: ["title", "body"], filters: ["priority", "category"], populate: { path: "author", select: "name" }, onCreate: (req) => ({ author: req.user.id }),
  after: async (req, d, k) => { if (k === "create") await notify((await User.find({ status: "Active" }).select("_id")).map((u: any) => u._id), "New company announcement", d.title, "announcement"); } });
export const recognition = crud(Recognition, { name: "Recognition", fields: ["employee", "month", "achievement", "message"], populate: { path: "employee", select: "name designation department" }, onCreate: (req) => ({ givenBy: req.user.id }) });
export const onboarding = crud(Onboarding, { name: "Onboarding", fields: ["employee", "tasks"], populate: E, scope: emp });
export const offboarding = crud(Offboarding, { name: "Offboarding", fields: ["employee", "lastDay", "status", "tasks"], populate: E, read: ["HR", "Admin"] });
export const auditLogs = crud(AuditLog, { name: "AuditLog", fields: [], write: null, read: ["Admin"], search: ["userName", "action", "resource"], filters: ["resource", "role"] });
// Feedback is anonymous: the author is never stored or returned
export const feedback = Router();
feedback.post("/", async (req, res) => { if (!req.body.message || !req.body.category) throw http(400, "Category and message are required"); await Feedback.create({ category: String(req.body.category), message: String(req.body.message).slice(0, 2000) }); res.status(201).json({ message: "Thanks for your anonymous feedback" }); });
feedback.get("/", allow("HR", "Admin"), async (_q, res) => res.json({ byCategory: await Feedback.aggregate([{ $group: { _id: "$category", count: { $sum: 1 } } }]), recent: await Feedback.find().sort({ createdAt: -1 }).limit(20).select("category message createdAt").lean() }));
// Documents with per-file authorization
const up = multer({ storage: multer.diskStorage({ destination: "uploads/docs", filename: (_q, f, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(f.originalname)}`) }), limits: { fileSize: 10e6 } });
const docScope = (req: any) => (req.user.role === "Employee" ? { $or: [{ owner: req.user.id }, { owner: null }, { owner: { $exists: false } }] } : {});
export const documents = Router();
documents.get("/", async (req: any, res) => res.json(await Document.find({ ...docScope(req), ...(req.query.q && { title: { $regex: esc(String(req.query.q)), $options: "i" } }) }).populate("owner", "name").sort({ createdAt: -1 }).lean()));
documents.post("/", allow("HR", "Admin"), up.single("file"), async (req: any, res) => { if (!req.file) throw http(400, "Please attach a file"); const d: any = await Document.create({ title: req.body.title || req.file.originalname, category: req.body.category, owner: req.body.owner || undefined, file: req.file.filename, mime: req.file.mimetype, uploadedBy: req.user.id }); if (d.owner) await notify([d.owner], "New document uploaded", d.title, "document"); await audit(req, "Uploaded document", "Document", d._id); res.status(201).json(d); });
documents.get("/:id/download", async (req: any, res) => { const d: any = await Document.findOne({ _id: req.params.id, ...docScope(req) }); if (!d) throw http(404, "Document not found"); res.download(path.resolve("uploads/docs", d.file), d.title + path.extname(d.file)); });
documents.delete("/:id", allow("HR", "Admin"), async (req: any, res) => { await Document.findByIdAndDelete(req.params.id); await audit(req, "Deleted document", "Document", req.params.id); res.json({ message: "Deleted" }); });
// Messages
export const messages = Router();
messages.get("/", async (req: any, res) => { // conversation list or thread
  const me = req.user.id, other = req.query.with && String(req.query.with);
  const f: any = other ? { $or: [{ from: me, to: other }, { from: other, to: me }] } : { $or: [{ from: me }, { to: me }, { department: (await User.findById(me).select("department") as any)?.department }] };
  if (req.query.q) f.body = { $regex: esc(String(req.query.q)), $options: "i" };
  res.json(await Message.find(f).populate("from to", "name profileImage").sort({ createdAt: other ? 1 : -1 }).limit(200).lean());
});
messages.post("/", async (req: any, res) => {
  const { to, department, body } = req.body; if (!body || (!to && !department)) throw http(400, "Recipient and message are required");
  if (department && req.user.role === "Employee") throw http(403, "Only HR can message a department");
  if (to && req.user.role === "Employee" && !(await User.exists({ _id: to, role: { $in: ["HR", "Admin"] } }))) throw http(403, "Employees can message HR");
  const m = await Message.create({ from: req.user.id, to, department, body: String(body).slice(0, 4000), readBy: [req.user.id] });
  const rec = to ? [to] : (await User.find({ department }).select("_id")).map((u: any) => u._id); await notify(rec, "New message", `${req.user.name}: ${String(body).slice(0, 60)}`, "message"); res.status(201).json(m);
});
messages.put("/:id/read", async (req: any, res) => { await Message.findByIdAndUpdate(req.params.id, { $addToSet: { readBy: req.user.id } }); res.json({ message: "Read" }); });
// Notifications
export const notifications = Router();
notifications.get("/", async (req: any, res) => res.json({ items: await Notification.find({ user: req.user.id }).sort({ createdAt: -1 }).limit(50).lean(), unread: await Notification.countDocuments({ user: req.user.id, read: false }) }));
notifications.put("/read-all", async (req: any, res) => { await Notification.updateMany({ user: req.user.id, read: false }, { read: true }); res.json({ message: "All marked as read" }); });
notifications.put("/:id/read", async (req: any, res) => { await Notification.updateOne({ _id: req.params.id, user: req.user.id }, { read: true }); res.json({ message: "Read" }); });
// Global search (scoped by role)
export const search = Router();
search.get("/", async (req: any, res) => {
  const q = String(req.query.q || "").trim(); if (q.length < 2) return res.json({});
  const rx = { $regex: esc(q), $options: "i" }, emp = req.user.role === "Employee";
  const [employees, ann, docs, msgs] = await Promise.all([User.find({ $or: [{ name: rx }, { designation: rx }] }).select("name designation employeeId profileImage").limit(8).lean(), Announcement.find({ title: rx }).select("title priority").limit(5).lean(),
    Document.find({ title: rx, ...docScope(req) }).select("title category").limit(5).lean(), Message.find({ body: rx, $or: [{ from: req.user.id }, { to: req.user.id }] }).select("body from to").limit(5).lean()]);
  res.json({ employees, announcements: ann, documents: docs, messages: msgs });
});
