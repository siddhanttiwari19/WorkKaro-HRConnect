import { Schema, model } from "mongoose";
export { Attendance, FaceProfile } from "./Face";
const oid = (ref: string) => ({ type: Schema.Types.ObjectId, ref });
const def = (name: string, s: any, idx?: any) => { const sc = new Schema(s, { timestamps: true }); if (idx) sc.index(idx); return model(name, sc); };
export const Department = def("Department", { name: { type: String, required: true, unique: true }, head: oid("User"), active: { type: Boolean, default: true } });
export const User = def("User", {
  name: { type: String, required: true, trim: true }, email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true, select: false }, role: { type: String, enum: ["Employee", "HR", "Admin"], default: "Employee" },
  employeeId: { type: String, unique: true }, department: oid("Department"), designation: String, phone: String, dob: Date, address: String,
  skills: [String], profileImage: String, status: { type: String, enum: ["Active", "Inactive"], default: "Active" },
  joiningDate: { type: Date, default: Date.now }, manager: oid("User"), employmentType: { type: String, default: "Full-time" }, location: String,
  leaveBalance: { casual: { type: Number, default: 8 }, sick: { type: Number, default: 6 }, earned: { type: Number, default: 10 } },
  settings: { theme: { type: String, default: "system" }, notifications: { email: { type: Boolean, default: true }, leave: { type: Boolean, default: true }, performance: { type: Boolean, default: true }, announcement: { type: Boolean, default: true } } },
  tokenVersion: { type: Number, default: 0 } });
export const Leave = def("Leave", { employee: oid("User"), type: { type: String, enum: ["Casual", "Sick", "Earned", "WFH", "Emergency"] }, startDate: Date, endDate: Date, days: Number, reason: String, document: String, status: { type: String, enum: ["Pending", "Approved", "Rejected", "Cancelled"], default: "Pending" }, approvedBy: oid("User"), comments: String }, { employee: 1, status: 1 });
export const Performance = def("Performance", { employee: oid("User"), reviewer: oid("User"), period: String, selfReview: String, managerReview: String, strengths: String, improvements: String, rating: { type: Number, min: 1, max: 5 }, kpi: Number, status: { type: String, enum: ["Draft", "Submitted", "Completed"], default: "Draft" }, nextReviewDate: Date });
export const Goal = def("Goal", { employee: oid("User"), title: String, progress: { type: Number, default: 0, min: 0, max: 100 }, status: { type: String, enum: ["Not Started", "In Progress", "Completed"], default: "Not Started" }, deadline: Date, assignedBy: oid("User") });
export const Message = def("Message", { from: oid("User"), to: oid("User"), department: oid("Department"), body: String, attachment: String, readBy: [oid("User")] });
export const Announcement = def("Announcement", { title: String, body: String, category: { type: String, enum: ["Company", "Policy", "Holiday", "Event", "Notice"], default: "Company" }, priority: { type: String, enum: ["GENERAL", "IMPORTANT", "URGENT"], default: "GENERAL" }, author: oid("User"), eventDate: Date });
export const Notification = def("Notification", { user: oid("User"), title: String, body: String, type: String, read: { type: Boolean, default: false } }, { user: 1, read: 1 });
export const Document = def("Document", { title: String, category: { type: String, enum: ["Policy", "Offer Letter", "ID Proof", "Salary", "Certificate", "Form", "Other"], default: "Other" }, owner: oid("User"), file: String, mime: String, uploadedBy: oid("User") });
export const AuditLog = def("AuditLog", { user: oid("User"), userName: String, role: String, action: String, resource: String, resourceId: String, ip: String });
export const Feedback = def("Feedback", { category: { type: String, enum: ["Workplace", "Management", "Culture", "Facilities", "Other"] }, message: String }); // anonymous: no author stored
export const Onboarding = def("Onboarding", { employee: oid("User"), tasks: [{ title: String, done: { type: Boolean, default: false } }] });
export const Offboarding = def("Offboarding", { employee: oid("User"), lastDay: Date, status: { type: String, default: "In Progress" }, tasks: [{ title: String, done: { type: Boolean, default: false } }] });
export const Recognition = def("Recognition", { employee: oid("User"), month: String, achievement: String, message: String, givenBy: oid("User") });
