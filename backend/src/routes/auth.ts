import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { auth, http } from "../middleware";
import { User } from "../models";
import { audit, sign } from "../utils";
export const nextEmpId = async () => "EMP" + String((await User.countDocuments()) + 1).padStart(3, "0");
const r = Router();
r.post("/register", async (req, res) => {
  const b = z.object({ name: z.string().min(2), email: z.string().email(), password: z.string().min(8, "Password must be at least 8 characters") }).parse(req.body);
  const u: any = await User.create({ ...b, password: await bcrypt.hash(b.password, 12), employeeId: await nextEmpId() });
  res.status(201).json({ token: sign(u), user: { id: u._id, name: u.name, role: u.role } });
});
r.post("/login", async (req: any, res) => {
  const b = z.object({ email: z.string().email(), password: z.string().min(1), remember: z.boolean().optional() }).parse(req.body);
  const u: any = await User.findOne({ email: b.email.toLowerCase() }).select("+password");
  if (!u || u.status !== "Active" || !(await bcrypt.compare(b.password, u.password))) throw http(401, "Invalid email or password");
  req.user = { id: String(u._id), name: u.name, role: u.role }; await audit(req, "Logged in", "Auth", u._id);
  res.json({ token: sign(u, b.remember), user: { id: u._id, name: u.name, role: u.role, email: u.email } });
});
r.post("/logout", auth, async (req: any, res) => { await audit(req, "Logged out", "Auth"); res.json({ message: "Signed out" }); });
r.post("/logout-all", auth, async (req: any, res) => { await User.findByIdAndUpdate(req.user.id, { $inc: { tokenVersion: 1 } }); res.json({ message: "Signed out of all devices" }); });
r.get("/me", auth, async (req: any, res) => res.json(await User.findById(req.user.id).populate("department manager", "name").lean()));
export default r;
