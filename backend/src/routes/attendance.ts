import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { allow, http } from "../middleware";
import { Attendance, User } from "../models";
import { audit } from "../utils";
import { challenge, enroll, markFace } from "../controllers/attendance.controller";
const r = Router(), HR = allow("HR", "Admin"), up = multer({ storage: multer.memoryStorage(), limits: { fileSize: 4e6 } });
r.get("/challenge", challenge);
r.post("/mark-face", up.fields([{ name: "neutral", maxCount: 1 }, { name: "turn", maxCount: 1 }]), markFace);
r.post("/enroll/:employeeId", HR, up.single("photo"), enroll);
r.get("/", async (req: any, res) => {
  const f: any = req.user.role === "Employee" ? { employee: req.user.id } : {};
  if (req.query.employee && req.user.role !== "Employee") f.employee = String(req.query.employee);
  if (req.query.status) f.status = String(req.query.status);
  if (req.query.from || req.query.to) f.date = { ...(req.query.from && { $gte: String(req.query.from) }), ...(req.query.to && { $lte: String(req.query.to) }) };
  if (req.query.department && req.user.role !== "Employee") f.employee = { $in: await User.find({ department: String(req.query.department) }).distinct("_id") };
  res.json(await Attendance.find(f).populate("employee", "name employeeId department").sort({ date: -1 }).limit(+req.query.limit || 200).lean());
});
r.get("/export", HR, async (_q, res) => {
  const rows: any[] = await Attendance.find().populate("employee", "name employeeId").sort({ date: -1 }).limit(5000).lean();
  res.type("text/csv").send(["Employee,ID,Date,Status,CheckIn,CheckOut,Hours", ...rows.map((a: any) => [a.employee?.name, a.employee?.employeeId, a.date, a.status, a.checkIn?.toISOString() || "", a.checkOut?.toISOString() || "", a.hours ?? ""].join(","))].join("\n"));
});
r.post("/", HR, async (req: any, res) => { // manual entry / correction
  const b = z.object({ employee: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), status: z.enum(["Present", "Late", "Absent", "WFH"]), checkIn: z.coerce.date().optional(), checkOut: z.coerce.date().optional() }).parse(req.body);
  const hours = b.checkIn && b.checkOut ? +((+b.checkOut - +b.checkIn) / 36e5).toFixed(2) : undefined;
  const a = await Attendance.findOneAndUpdate({ employee: b.employee, date: b.date }, { ...b, hours, method: "manual" }, { upsert: true, new: true }); await audit(req, "Corrected attendance", "Attendance", a._id); res.status(201).json(a);
});
r.put("/:id", HR, async (req: any, res) => { const a = await Attendance.findByIdAndUpdate(req.params.id, { status: req.body.status, method: "manual" }, { new: true, runValidators: true }); if (!a) throw http(404, "Record not found"); await audit(req, "Corrected attendance", "Attendance", a._id); res.json(a); });
export default r;
