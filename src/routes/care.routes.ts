import { Router, type Response } from "express";
import { ObjectId } from "mongodb";
import { db } from "../config/db.js";
import { env } from "../config/env.js";
import { appointmentsCollection as A, availabilitySlotsCollection as S, paymentsCollection as P, doctorProfilesCollection as D, reviewsCollection as R, departmentsCollection as DP, prescriptionsCollection as RX, wishlistsCollection as W, userProfilesCollection as U } from "../config/collections.js";
import { authenticate, requireRole, requireVerifiedOperator } from "../middlewares/auth.middleware.js";

const router = Router();
const uid = (res: Response) => (res.locals.authUser as { id: string }).id;
const patient = [authenticate, requireRole("patient")];
const operator = [authenticate, requireRole("operator"), requireVerifiedOperator];
const SSL = process.env.SSLCOMMERZ_LIVE === "true" ? "https://securepay.sslcommerz.com" : "https://sandbox.sslcommerz.com";
const store = () => ({ store_id: process.env.SSLCOMMERZ_STORE_ID ?? "", store_passwd: process.env.SSLCOMMERZ_STORE_PASSWORD ?? "" });

async function release(filter: object) {
  for (const a of await A.find({ ...filter, status: "pending", paymentStatus: "unpaid" }).toArray()) {
    await A.updateOne({ _id: a._id }, { $set: { status: "cancelled", slotClaimed: false, updatedAt: new Date() } });
    await S.updateOne({ _id: a.slotId }, { $set: { status: "available" } });
  }
}

router.get("/booking/slots/:doctorId", async (req, res) => {
  if (!ObjectId.isValid(String(req.params.doctorId))) return res.status(400).json({ message: "Invalid doctor." });
  await release({ holdExpiresAt: { $lt: new Date() } });
  const data = await S.find({ doctorProfileId: new ObjectId(String(req.params.doctorId)), status: "available", startAt: { $gt: new Date() } }).sort({ startAt: 1 }).limit(60).toArray();
  res.json({ data });
});

router.post("/booking", ...patient, async (req, res) => {
  const { slotId, symptoms } = req.body;
  if (!ObjectId.isValid(slotId)) return res.status(400).json({ message: "Invalid slot." });
  const slot = await S.findOneAndUpdate({ _id: new ObjectId(String(slotId)), status: "available", startAt: { $gt: new Date() } }, { $set: { status: "booked" } });
  if (!slot) return res.status(409).json({ message: "This slot is already booked." });
  const now = new Date(), ref = "MB" + new ObjectId().toString().toUpperCase(), appointmentId = new ObjectId();
  try {
    await A.insertOne({ _id: appointmentId, bookingReference: ref, patientUserId: uid(res), doctorUserId: slot.doctorUserId, doctorProfileId: slot.doctorProfileId, slotId: slot._id, ...(slot.clinicId && { clinicId: slot.clinicId }), startAt: slot.startAt, endAt: slot.endAt, timeZone: slot.timeZone, mode: slot.mode, feeAmountMinor: slot.feeAmountMinor, currency: slot.currency, status: "pending", paymentStatus: "unpaid", slotClaimed: true, holdExpiresAt: new Date(+now + 30 * 60000), symptomSummary: String(symptoms ?? "").slice(0, 1000), createdAt: now, updatedAt: now } as any);
    await P.insertOne({ appointmentId, bookingReference: ref, patientUserId: uid(res), provider: "sslcommerz", providerTransactionId: ref, amountMinor: slot.feeAmountMinor, currency: slot.currency, status: "initiated", createdAt: now, updatedAt: now } as any);
    const cb = (s: string) => `${env.BETTER_AUTH_URL}/api/payment-callback/${s}`;
    const r = await fetch(`${SSL}/gwprocess/v4/api.php`, { method: "POST", body: new URLSearchParams({ ...store(), total_amount: (slot.feeAmountMinor / 100).toFixed(2), currency: slot.currency, tran_id: ref, success_url: cb("success"), fail_url: cb("fail"), cancel_url: cb("cancel"), cus_name: "Patient", cus_email: "patient@medibridge.com", cus_add1: "Dhaka", cus_city: "Dhaka", cus_country: "Bangladesh", cus_phone: "01700000000", shipping_method: "NO", product_name: "Consultation", product_category: "Healthcare", product_profile: "non-physical-goods" }) });
    const gateway = (await r.json() as { GatewayPageURL?: string }).GatewayPageURL;
    if (!gateway) throw new Error("gateway");
    res.json({ url: gateway });
  } catch {
    await release({ _id: appointmentId });
    await S.updateOne({ _id: slot._id }, { $set: { status: "available" } });
    res.status(502).json({ message: "Payment could not be started." });
  }
});

router.post("/payment-callback/:result", async (req, res) => {
  const { tran_id, val_id } = req.body;
  const back = (s: string) => res.redirect(303, `${env.CLIENT_URL}/dashboard/patient/appointments?payment=${s}`);
  const pay = await P.findOne({ providerTransactionId: String(tran_id) });
  if (!pay) return back("fail");
  if (pay.status === "paid") return back("success");
  // Always confirm with SSLCommerz; never trust the redirect body
  const q = new URLSearchParams({ val_id: String(val_id ?? ""), ...store(), format: "json" });
  const v = val_id ? await (await fetch(`${SSL}/validator/api/validationserverAPI.php?${q}`)).json() as any : {};
  if (["VALID", "VALIDATED"].includes(v.status) && v.tran_id === pay.bookingReference && Math.round(Number(v.currency_amount) * 100) === pay.amountMinor) {
    const done = await A.updateOne({ _id: pay.appointmentId, status: "pending" }, { $set: { status: "confirmed", paymentStatus: "paid", updatedAt: new Date() }, $unset: { holdExpiresAt: "" } });
    await P.updateOne({ _id: pay._id }, { $set: { status: "paid", paidAt: new Date(), updatedAt: new Date() } });
    return back(done.modifiedCount ? "success" : "review");
  }
  // Unverified redirects only leave the hold to expire
  back(req.params.result === "cancel" ? "cancel" : "fail");
});

router.post("/ai/chat", ...patient, async (req, res) => {
  const message = String(req.body.message ?? "").slice(0, 2000);
  if (!message) return res.status(400).json({ message: "Message is required." });
  const doctors = await D.aggregate([{ $match: { verificationStatus: "approved" } }, { $limit: 30 }, { $lookup: { from: "departments", localField: "specialtyIds", foreignField: "_id", as: "s" } }]).toArray();
  const list = doctors.map(d => `${d.professionalTitle} - ${d.s.map((x: { name: string }) => x.name).join(", ")} (/doctors/${d._id})`).join("\n");
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" }, body: JSON.stringify({ systemInstruction: { parts: [{ text: `You give initial health triage. Recommend a department and suitable doctors from this list only. For emergencies say to seek emergency care now. Say this is not medical advice.\n${list}` }] }, contents: [{ role: "user", parts: [{ text: message }] }] }) });
  const body = await r.json() as any;
  if (!r.ok) console.error("Gemini error:", r.status, body.error?.message);
  const reply = body.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!reply) return res.status(502).json({ message: "AI is unavailable right now." });
  res.json({ reply });
});

router.get("/operator/queue", ...operator, async (_req, res) => {
  res.json({ data: await A.find({ doctorUserId: uid(res), paymentStatus: "paid" }).sort({ startAt: 1 }).limit(100).toArray() });
});

router.patch("/operator/queue/:id", ...operator, async (req, res) => {
  const next = req.body.status, from = next === "in_progress" ? "confirmed" : next === "completed" ? "in_progress" : null;
  if (!from || !ObjectId.isValid(String(req.params.id))) return res.status(400).json({ message: "Invalid update." });
  const r = await A.updateOne({ _id: new ObjectId(String(req.params.id)), doctorUserId: uid(res), status: from }, { $set: { status: next, updatedAt: new Date() } });
  res.status(r.modifiedCount ? 200 : 409).json({ message: r.modifiedCount ? "Updated." : "Status cannot change." });
});

router.get("/analytics/operator", ...operator, async (_req, res) => {
  const data = await A.aggregate([
    { $match: { doctorUserId: uid(res), paymentStatus: "paid" } },
    { $lookup: { from: "reviews", localField: "_id", foreignField: "appointmentId", as: "r" } },
    { $group: { _id: { $dateToString: { format: "%Y-%m", date: "$startAt" } }, appointments: { $sum: 1 }, revenueMinor: { $sum: "$feeAmountMinor" }, rating: { $avg: { $first: "$r.rating" } } } },
    { $project: { _id: 0, month: "$_id", appointments: 1, revenueMinor: 1, rating: 1 } },
    { $sort: { month: 1 } },
  ]).toArray();
  res.json({ data });
});

const admin = [authenticate, requireRole("admin")];

router.get("/admin-overview", ...admin, async (_req, res) => {
  const [totals] = await A.aggregate([{ $match: { paymentStatus: "paid" } }, { $group: { _id: null, revenueMinor: { $sum: "$feeAmountMinor" }, paidAppointments: { $sum: 1 } } }]).toArray();
  const transactions = await P.find().sort({ createdAt: -1 }).limit(50).toArray();
  const users = await U.countDocuments();
  const top = await A.aggregate([{ $lookup: { from: "doctor_profiles", localField: "doctorProfileId", foreignField: "_id", as: "d" } }, { $unwind: "$d" }, { $unwind: "$d.specialtyIds" }, { $lookup: { from: "departments", localField: "d.specialtyIds", foreignField: "_id", as: "s" } }, { $group: { _id: { $first: "$s.name" }, count: { $sum: 1 } } }, { $sort: { count: -1 } }, { $limit: 3 }]).toArray();
  res.json({ users, top, revenueMinor: totals?.revenueMinor ?? 0, paidAppointments: totals?.paidAppointments ?? 0, transactions });
});

router.post("/operator/queue/:id/prescription", ...operator, async (req, res) => {
  const text = String(req.body.notes ?? "").trim().slice(0, 3000);
  if (!text || !ObjectId.isValid(String(req.params.id))) return res.status(400).json({ message: "Notes are required." });
  const a = await A.findOne({ _id: new ObjectId(String(req.params.id)), doctorUserId: uid(res), status: { $in: ["in_progress", "completed"] } });
  if (!a) return res.status(404).json({ message: "Appointment not found." });
  const now = new Date();
  await RX.updateOne({ appointmentId: a._id }, { $set: { consultationNotes: text, attachmentUrls: /^https:\/\//.test(String(req.body.attachmentUrl)) ? [String(req.body.attachmentUrl)] : [], updatedAt: now }, $setOnInsert: { patientUserId: a.patientUserId, doctorUserId: a.doctorUserId, doctorProfileId: a.doctorProfileId, medications: [], status: "active", issuedAt: now, createdAt: now } }, { upsert: true });
  res.json({ message: "Prescription saved." });
});

router.get("/my-prescriptions", ...patient, async (_req, res) => {
  res.json({ data: await RX.find({ patientUserId: uid(res), status: "active" }).sort({ issuedAt: -1 }).toArray() });
});

router.get("/wishlist", ...patient, async (_req, res) => {
  res.json({ data: await W.aggregate([{ $match: { patientUserId: uid(res) } }, { $lookup: { from: "doctor_profiles", localField: "doctorProfileId", foreignField: "_id", as: "d" } }, { $unwind: "$d" }, { $project: { _id: 0, id: "$d._id", title: "$d.professionalTitle" } }]).toArray() });
});

router.post("/wishlist/:doctorId", ...patient, async (req, res) => {
  const id = String(req.params.doctorId);
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid doctor." });
  const filter = { patientUserId: uid(res), doctorProfileId: new ObjectId(id) };
  const { deletedCount } = await W.deleteOne(filter);
  if (!deletedCount) await W.insertOne({ ...filter, createdAt: new Date(), updatedAt: new Date() } as any);
  res.json({ saved: !deletedCount });
});

router.get("/operator/queue/:id/history", ...operator, async (req, res) => {
  if (!ObjectId.isValid(String(req.params.id))) return res.status(400).json({ message: "Invalid appointment." });
  const current = await A.findOne({ _id: new ObjectId(String(req.params.id)), doctorUserId: uid(res), paymentStatus: "paid" });
  if (!current) return res.status(404).json({ message: "Appointment not found." });
  const data = await A.find({ doctorUserId: uid(res), patientUserId: current.patientUserId, paymentStatus: "paid", _id: { $ne: current._id } }).sort({ startAt: -1 }).limit(10).toArray();
  res.json({ data });
});

router.get("/admin-users", ...admin, async (_req, res) => {
  res.json({ data: await db.collection("user").find({}, { projection: { name: 1, email: 1, role: 1 } }).limit(100).toArray() });
});

router.patch("/admin-users/:id", ...admin, async (req, res) => {
  const id = String(req.params.id), role = String(req.body.role);
  if (!ObjectId.isValid(id) || !["patient", "operator", "admin"].includes(role)) return res.status(400).json({ message: "Invalid request." });
  if (id === uid(res)) return res.status(400).json({ message: "You cannot change your own role." });
  await db.collection("user").updateOne({ _id: new ObjectId(id) }, { $set: { role, updatedAt: new Date() } });
  res.json({ message: "Role updated." });
});

router.post("/review/:id", ...patient, async (req, res) => {
  const rating = Number(req.body.rating), id = String(req.params.id);
  if (!ObjectId.isValid(id) || !Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Invalid review." });
  const a = await A.findOne({ _id: new ObjectId(id), patientUserId: uid(res), status: "completed" });
  if (!a) return res.status(404).json({ message: "Completed appointment not found." });
  const now = new Date();
  await R.updateOne({ appointmentId: a._id }, { $set: { rating, comment: String(req.body.comment ?? "").slice(0, 500), updatedAt: now }, $setOnInsert: { patientUserId: a.patientUserId, doctorProfileId: a.doctorProfileId, status: "published", createdAt: now } } as any, { upsert: true });
  const [stat] = await R.aggregate([{ $match: { doctorProfileId: a.doctorProfileId } }, { $group: { _id: null, avg: { $avg: "$rating" }, n: { $sum: 1 } } }]).toArray();
  await D.updateOne({ _id: a.doctorProfileId }, { $set: { ratingAverage: stat?.avg ?? rating, reviewCount: stat?.n ?? 1 } });
  res.json({ message: "Review saved." });
});

router.get("/admin-departments", ...admin, async (_req, res) => {
  res.json({ data: await DP.find().sort({ sortOrder: 1 }).toArray() });
});

router.post("/admin-departments", ...admin, async (req, res) => {
  const name = String(req.body.name ?? "").trim().slice(0, 80), description = String(req.body.description ?? "").trim().slice(0, 300);
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!slug || !description) return res.status(400).json({ message: "Name and description are required." });
  if (await DP.findOne({ slug })) return res.status(409).json({ message: "Department already exists." });
  const now = new Date();
  await DP.insertOne({ name, slug, description, isActive: true, sortOrder: (await DP.countDocuments()) + 1, createdAt: now, updatedAt: now } as any);
  res.json({ message: "Department added." });
});

router.patch("/admin-departments/:id", ...admin, async (req, res) => {
  const id = String(req.params.id), { isActive, description } = req.body;
  if (!ObjectId.isValid(id)) return res.status(400).json({ message: "Invalid department." });
  await DP.updateOne({ _id: new ObjectId(id) }, { $set: { ...(typeof isActive === "boolean" && { isActive }), ...(typeof description === "string" && description.trim() && { description: description.trim().slice(0, 300) }), updatedAt: new Date() } });
  res.json({ message: "Department updated." });
});

export default router;
