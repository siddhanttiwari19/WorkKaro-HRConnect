import { Router } from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import { z } from "zod";
import { allow, http } from "../middleware";
import { User } from "../models";
import { audit, esc, pick } from "../utils";
import { nextEmpId } from "./auth";
const r = Router(), HR = allow("HR", "Admin");
const up = multer({ storage: multer.diskStorage({ destination: "uploads", filename: (q: any, f, cb) => cb(null, `${q.user.id}-${Date.now()}${path.extname(f.originalname)}`) }), limits: { fileSize: 2e6 }, fileFilter: (_q, f, cb) => cb(null, /^image\/(jpeg|png|webp)$/.test(f.mimetype)) });
const DIR = "name email designation department profileImage status employeeId";
const F = ["name", "email", "department", "designation", "phone", "dob", "address", "skills", "status", "joiningDate", "manager", "employmentType", "location"];
r.get("/", async (req: any, res) => {
  const page = Math.max(1, +req.query.page || 1), limit = Math.min(100, +req.query.limit || 20), f: any = {};
  ["department", "status", "designation", "role"].forEach(k => req.query[k] && (f[k] = String(req.query[k])));
  if (req.query.q) f.$or = ["name", "email", "employeeId"].map(k => ({ [k]: { $regex: esc(String(req.query.q)), $options: "i" } }));
  const [items, total] = await Promise.all([User.find(f).select(req.user.role === "Employee" ? DIR : "-tokenVersion").populate("department", "name").sort({ name: 1 }).skip((page - 1) * limit).limit(limit).lean(), User.countDocuments(f)]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});
r.put("/me/profile", async (req: any, res) => res.json(await User.findByIdAndUpdate(req.user.id, pick(req.body, ["name", "phone", "address", "skills"]), { new: true, runValidators: true })));
r.put("/me/settings", async (req: any, res) => { const b = pick(req.body, ["theme", "notifications"]); res.json((await User.findByIdAndUpdate(req.user.id, { $set: Object.fromEntries(Object.entries(b).map(([k, v]) => [`settings.${k}`, v])) }, { new: true }) as any).settings); });
r.put("/me/password", async (req: any, res) => {
  const b = z.object({ current: z.string(), next: z.string().min(8, "Password must be at least 8 characters") }).parse(req.body);
  const u: any = await User.findById(req.user.id).select("+password");
  if (!(await bcrypt.compare(b.current, u.password))) throw http(400, "Current password is incorrect");
  u.password = await bcrypt.hash(b.next, 12); await u.save(); await audit(req, "Changed password", "Auth"); res.json({ message: "Password changed successfully" });
});
r.post("/me/photo", up.single("photo"), async (req: any, res) => { if (!req.file) throw http(400, "Please choose a JPG, PNG or WebP image under 2 MB"); await User.findByIdAndUpdate(req.user.id, { profileImage: `/uploads/${req.file.filename}` }); await audit(req, "Updated profile photo", "User", req.user.id); res.json({ profileImage: `/uploads/${req.file.filename}` }); });
r.delete("/me/photo", async (req: any, res) => { await User.findByIdAndUpdate(req.user.id, { $unset: { profileImage: 1 } }); res.json({ message: "Photo removed" }); });
r.get("/:id", async (req: any, res) => {
  const own = req.params.id === req.user.id, u = await User.findById(req.params.id).select(own || req.user.role !== "Employee" ? "-tokenVersion" : DIR).populate("department manager", "name").lean();
  if (!u) throw http(404, "Employee not found"); res.json(u);
});
r.post("/", HR, async (req: any, res) => {
  const b = z.object({ name: z.string().min(2), email: z.string().email(), role: z.enum(["Employee", "HR", "Admin"]).default("Employee"), password: z.string().min(8).default("Welcome@123") }).passthrough().parse(req.body);
  if (b.role !== "Employee" && req.user.role !== "Admin") throw http(403, "Only Admin can create HR or Admin accounts");
  const u: any = await User.create({ ...pick(req.body, F), role: b.role, password: await bcrypt.hash(b.password, 12), employeeId: await nextEmpId() });
  await audit(req, "Created employee", "User", u._id); res.status(201).json({ id: u._id, employeeId: u.employeeId });
});
r.put("/:id", HR, async (req: any, res) => {
  const t: any = await User.findById(req.params.id).select("role"); if (!t) throw http(404, "Employee not found");
  if (req.user.role !== "Admin" && t.role !== "Employee") throw http(403, "Only Admin can edit HR or Admin accounts");
  const u = await User.findByIdAndUpdate(req.params.id, { ...pick(req.body, F), ...(req.user.role === "Admin" ? pick(req.body, ["role"]) : {}) }, { new: true, runValidators: true });
  await audit(req, "Updated employee", "User", req.params.id); res.json(u);
});
r.delete("/:id", HR, async (req: any, res) => {
  const t: any = await User.findById(req.params.id).select("role"); if (!t) throw http(404, "Employee not found");
  if (req.params.id === req.user.id) throw http(400, "You cannot deactivate yourself");
  if (req.user.role !== "Admin" && t.role !== "Employee") throw http(403, "Only Admin can deactivate HR or Admin accounts");
  await User.findByIdAndUpdate(req.params.id, { status: "Inactive", $inc: { tokenVersion: 1 } }); await audit(req, "Deactivated employee", "User", req.params.id); res.json({ message: "Employee deactivated" });
});
export default r;
