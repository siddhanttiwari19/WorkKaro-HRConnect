import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { cfg } from "./config";
import * as M from "./models";
let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647), pickOne = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const key = (d: Date) => d.toISOString().slice(0, 10);
(async () => {
  await mongoose.connect(cfg.mongo); await mongoose.connection.dropDatabase();
  const pw = await bcrypt.hash("Demo@1234", 10);
  const depts: any[] = await M.Department.insertMany(["Engineering", "Human Resources", "Finance", "Marketing", "Sales", "Operations"].map(name => ({ name })));
  const names = ["Siddhant Tiwari", "Aarav Mehta", "Neha Verma", "Rohan Das", "Kabir Khan", "Ishita Rao", "Vikram Nair", "Ananya Joshi", "Meera Iyer", "Arjun Patel", "Sana Sheikh", "Dev Malhotra", "Tanya Bose", "Yash Kapoor", "Riya Sen", "Karan Bhatia", "Pooja Nanda", "Nikhil Rane", "Divya Menon", "Harsh Vora"];
  const titles: any = { 0: ["Frontend Developer", "Backend Developer", "ML Engineer", "QA Engineer"], 1: ["HR Executive"], 2: ["Accountant"], 3: ["Content Lead", "SEO Analyst"], 4: ["Account Executive"], 5: ["Ops Associate"] };
  const mk = (name: string, email: string, role: string, i: number, d: number) => ({ name, email, role, password: pw, employeeId: "EMP" + String(i + 1).padStart(3, "0"), department: depts[d]._id, designation: role === "Employee" ? pickOne(titles[d]) : role === "HR" ? "HR Manager" : "System Admin",
    phone: "98" + Math.floor(1e7 + rnd() * 9e7), skills: ["React", "Node.js", "Python"].slice(0, 1 + (i % 3)), joiningDate: new Date(Date.now() - (30 + rnd() * 700) * 864e5), location: "Noida", employmentType: "Full-time" });
  const staff: any[] = [mk("Aman Gupta", "admin@hrconnect.com", "Admin", 0, 1), mk("Priya Singh", "hr@hrconnect.com", "HR", 1, 1), mk("Rahul Sharma", "hr2@hrconnect.com", "HR", 2, 1)];
  const emps = names.map((n, i) => mk(n, i == 0 ? "employee@hrconnect.com" : n.split(" ")[0].toLowerCase() + "@hrconnect.com", "Employee", i + 3, i == 0 ? 0 : Math.floor(rnd() * 6)));
  const users: any[] = await M.User.insertMany([...staff, ...emps]); const E = users.slice(3), hr = users[1];
  await M.Department.updateOne({ _id: depts[1]._id }, { head: hr._id });
  const att: any[] = [];
  for (const u of E) for (let k = 1; k <= 30; k++) { const d = new Date(Date.now() - k * 864e5); if ([0, 6].includes(d.getDay())) continue; const r = rnd(), st = r < .8 ? "Present" : r < .9 ? "Late" : r < .95 ? "WFH" : "Absent";
    const ci = new Date(d); ci.setHours(st === "Late" ? 9 : 8, st === "Late" ? 35 + Math.floor(rnd() * 25) : 40 + Math.floor(rnd() * 20)); const co = new Date(ci.getTime() + (8 + rnd()) * 36e5);
    att.push(st === "Absent" ? { employee: u._id, date: key(d), status: st, method: "manual" } : { employee: u._id, date: key(d), status: st, checkIn: ci, checkOut: co, hours: +((+co - +ci) / 36e5).toFixed(2), method: "manual" }); }
  await M.Attendance.insertMany(att);
  const types = ["Casual", "Sick", "Earned", "WFH", "Emergency"], sts = ["Pending", "Approved", "Rejected"];
  await M.Leave.insertMany(E.flatMap((u: any, i: number) => [0, 1].map(j => { const st = new Date(Date.now() + (rnd() * 40 - 20) * 864e5), n = 1 + Math.floor(rnd() * 3); return { employee: u._id, type: pickOne(types), startDate: st, endDate: new Date(+st + (n - 1) * 864e5), days: n, reason: pickOne(["Family function", "Fever", "Personal work", "Travel", "Medical appointment"]), status: i < 6 && j == 0 ? "Pending" : pickOne(sts), approvedBy: hr._id }; })));
  await M.Performance.insertMany(E.map((u: any) => ({ employee: u._id, reviewer: hr._id, period: "H1 2026", selfReview: "Met most goals and learned new tools.", managerReview: "Reliable contributor.", strengths: "Ownership, communication", improvements: "Documentation", rating: Math.min(5, Math.max(1.5, +(2 + rnd() * 3).toFixed(1))), kpi: Math.round(60 + rnd() * 40), status: "Completed", nextReviewDate: new Date(Date.now() + (7 + rnd() * 60) * 864e5) })));
  await M.Goal.insertMany(E.flatMap((u: any) => ["Complete certification", "Deliver quarterly project"].map(title => { const p = Math.floor(rnd() * 100); return { employee: u._id, title, progress: p, status: p >= 100 ? "Completed" : p > 0 ? "In Progress" : "Not Started", deadline: new Date(Date.now() + 40 * 864e5), assignedBy: hr._id }; })));
  await M.Announcement.insertMany([["Year-end holiday schedule", "Office closed 25 Dec - 1 Jan.", "Holiday", "IMPORTANT", 14], ["Annual performance reviews", "Self-review window opens Monday.", "Notice", "URGENT", 9], ["Team lunch on Friday", "1 PM in the cafeteria.", "Event", "GENERAL", 3], ["Updated leave policy", "Earned leave carry-forward raised to 5 days.", "Policy", "IMPORTANT", -2]].map(a => ({ title: a[0], body: a[1], category: a[2], priority: a[3], author: hr._id, eventDate: new Date(Date.now() + (a[4] as number) * 864e5) })));
  await M.Message.insertMany([{ from: E[0]._id, to: hr._id, body: "Hi HR, can you share the leave policy document?", readBy: [E[0]._id] }, { from: hr._id, to: E[0]._id, body: "Sure! It is uploaded under Documents.", readBy: [hr._id] }]);
  await M.Notification.insertMany(E.slice(0, 5).flatMap((u: any) => [{ user: u._id, title: "New company announcement", body: "Year-end holiday schedule", type: "announcement" }, { user: u._id, title: "Performance review available", body: "Your H1 2026 review is ready.", type: "performance" }]));
  await M.Document.insertMany([{ title: "Employee Handbook", category: "Policy", file: "sample.pdf", uploadedBy: hr._id }, { title: "Leave Policy 2026", category: "Policy", file: "sample.pdf", uploadedBy: hr._id }]);
  await M.Recognition.create({ employee: E[5]._id, month: "November 2026", achievement: "Shipped the ML pipeline two weeks early", message: "Outstanding work!", givenBy: hr._id });
  await M.Onboarding.create({ employee: E[19]._id, tasks: ["Submit documents", "Complete HR orientation", "Create account", "Meet manager", "Complete technical onboarding"].map((title, i) => ({ title, done: i < 4 })) });
  await M.Offboarding.create({ employee: E[18]._id, lastDay: new Date(Date.now() + 14 * 864e5), tasks: ["Exit interview", "Document clearance", "Asset return", "Account deactivation", "Final approval"].map(title => ({ title })) });
  await M.Feedback.insertMany([{ category: "Facilities", message: "More meeting rooms please." }, { category: "Culture", message: "Loving the team events." }]);
  await M.AuditLog.insertMany([{ userName: "Aman Gupta", role: "Admin", action: "Created employee", resource: "User" }, { userName: "Priya Singh", role: "HR", action: "Published announcement", resource: "Announcement" }]);
  console.log("Seeded 1 admin, 2 HR, 20 employees.\nLogin: admin@hrconnect.com | hr@hrconnect.com | employee@hrconnect.com  — password Demo@1234");
  process.exit(0);
})();
