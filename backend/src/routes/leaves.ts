import { z } from "zod";
import { http, allow } from "../middleware";
import { Leave, User } from "../models";
import { audit, days, notify } from "../utils";
import { crud } from "./crud";
const own = (req: any) => (req.user.role === "Employee" ? { employee: req.user.id } : {});
const r = crud(Leave, { name: "Leave", fields: [], write: null, populate: { path: "employee", select: "name employeeId department" }, filters: ["status", "type", "employee"], scope: own });
const key: any = { Casual: "casual", Sick: "sick", Earned: "earned" };
r.post("/", async (req: any, res) => {
  const b = z.object({ type: z.enum(["Casual", "Sick", "Earned", "WFH", "Emergency"]), startDate: z.coerce.date(), endDate: z.coerce.date(), reason: z.string().min(3), document: z.string().optional() }).parse(req.body);
  if (b.endDate < b.startDate) throw http(400, "End date must be after start date");
  const n = days(b.startDate, b.endDate), u: any = await User.findById(req.user.id);
  if (key[b.type] && u.leaveBalance[key[b.type]] < n) throw http(400, `Not enough ${b.type} leave. You have ${u.leaveBalance[key[b.type]]} day(s).`);
  const l = await Leave.create({ ...b, employee: req.user.id, days: n }); await audit(req, "Applied for leave", "Leave", l._id);
  const hr = await User.find({ role: "HR", status: "Active" }).select("_id"); await notify(hr.map((h: any) => h._id), "New leave request", `${req.user.name} requested ${n} day(s) of ${b.type} leave.`, "leave");
  res.status(201).json(l);
});
r.put("/:id/cancel", async (req: any, res) => { const l: any = await Leave.findOne({ _id: req.params.id, employee: req.user.id, status: "Pending" }); if (!l) throw http(404, "Pending request not found"); l.status = "Cancelled"; await l.save(); res.json(l); });
for (const [path, status] of [["approve", "Approved"], ["reject", "Rejected"]] as const)
  r.put(`/:id/${path}`, allow("HR", "Admin"), async (req: any, res) => {
    const l: any = await Leave.findOne({ _id: req.params.id, status: "Pending" }); if (!l) throw http(409, "This request has already been handled");
    if (String(l.employee) === req.user.id) throw http(403, "You cannot review your own leave request");
    if (status === "Approved" && key[l.type]) await User.findByIdAndUpdate(l.employee, { $inc: { [`leaveBalance.${key[l.type]}`]: -l.days } });
    l.status = status; l.approvedBy = req.user.id; l.comments = String(req.body?.comments || "").slice(0, 500); await l.save();
    await audit(req, `${status} leave`, "Leave", l._id); await notify([l.employee], `Leave ${status.toLowerCase()}`, `Your ${l.type} leave request was ${status.toLowerCase()}.`, "leave"); res.json(l);
  });
export default r;
