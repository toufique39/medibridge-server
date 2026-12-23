import type { RequestHandler } from "express";
import PDFDocument from "pdfkit";

import {
  getPatientReceiptData,
} from "../services/patient-receipt.service.js";

function formatDate(value: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Dhaka",
  }).format(new Date(value));
}

function formatMoney(amountMinor: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-BD", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amountMinor / 100);
  } catch {
    return `${(amountMinor / 100).toFixed(2)} ${currency}`;
  }
}

function drawDivider(doc: PDFKit.PDFDocument) {
  const y = doc.y + 5;

  doc
    .moveTo(50, y)
    .lineTo(545, y)
    .lineWidth(0.7)
    .strokeColor("#e2e8f0")
    .stroke();

  doc.y = y + 18;
}

function drawDetail(
  doc: PDFKit.PDFDocument,
  label: string,
  value: string,
) {
  doc
    .font("Helvetica")
    .fontSize(9)
    .fillColor("#64748b")
    .text(label.toUpperCase(), 50, doc.y, {
      width: 495,
    });

  doc.moveDown(0.25);

  doc
    .font("Helvetica-Bold")
    .fontSize(10)
    .fillColor("#0f172a")
    .text(value, {
      width: 495,
    });

  doc.moveDown(0.65);
}

export const downloadPatientReceiptHandler: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const authUser = res.locals.authUser;

    if (!authUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const paymentId = req.params.paymentId;

    if (typeof paymentId !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid payment ID.",
      });
    }

    const receiptData = await getPatientReceiptData(
      paymentId,
      authUser.id,
    );

    if (!receiptData) {
      return res.status(404).json({
        success: false,
        message: "Payment record not found.",
      });
    }

    const {
      payment,
      appointment,
      doctor,
      clinic,
    } = receiptData;

    // A receipt can only be issued for a successfully paid transaction.
    if (
      payment.status !== "paid" ||
      appointment.paymentStatus !== "paid"
    ) {
      return res.status(409).json({
        success: false,
        message: "A receipt is available only after payment confirmation.",
      });
    }

    const currency = payment.currency || "BDT";

    const consultationFee = formatMoney(
      appointment.feeAmountMinor,
      appointment.currency || currency,
    );

    const totalPaid = formatMoney(
      payment.amountMinor,
      currency,
    );

    const bookingReference = payment.bookingReference;

    const safeReference = bookingReference.replace(
      /[^a-zA-Z0-9_-]/g,
      "-",
    );

    const filename = `MediBridge-Receipt-${safeReference}.pdf`;

    const doc = new PDFDocument({
      size: "A4",
      margins: {
        top: 48,
        bottom: 48,
        left: 50,
        right: 50,
      },
      info: {
        Title: `MediBridge Payment Receipt - ${bookingReference}`,
        Author: "MediBridge",
        Subject: "Confirmed consultation payment receipt",
      },
    });

    res.setHeader("Content-Type", "application/pdf");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`,
    );

    res.setHeader(
      "Cache-Control",
      "private, no-store, max-age=0",
    );

    // Handle PDF stream errors safely.
    doc.on("error", (error) => {
      if (res.headersSent) {
        res.destroy(error);
      } else {
        next(error);
      }
    });

    // Stream the PDF directly to the authenticated HTTP response.
    doc.pipe(res);

    // -----------------------------------
    // Header
    // -----------------------------------

    doc
      .font("Helvetica-Bold")
      .fontSize(25)
      .fillColor("#0f766e")
      .text("MediBridge");

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#64748b")
      .text("Healthcare Consultation & Payment Receipt");

    doc.moveDown(1.5);

    doc
      .roundedRect(50, doc.y, 495, 76, 10)
      .fill("#ecfdf5");

    const statusY = doc.y + 15;

    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#047857")
      .text("PAYMENT CONFIRMED", 68, statusY);

    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#475569")
      .text(
        "This receipt records a successfully paid transaction.",
        68,
        statusY + 24,
      );

    doc.y += 95;

    // -----------------------------------
    // Receipt Information
    // -----------------------------------

    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor("#0f172a")
      .text("Receipt Information");

    doc.moveDown(0.8);

    drawDetail(doc, "Booking Reference", bookingReference);

    drawDetail(doc, "Payment Record ID", payment._id.toString());

    drawDetail(
      doc,
      "Transaction ID",
      payment.providerTransactionId || "Not provided by payment provider",
    );

    drawDetail(
      doc,
      "Payment Provider",
      payment.provider,
    );

    drawDetail(
      doc,
      "Payment Date",
      formatDate(payment.createdAt),
    );

    drawDivider(doc);

    // -----------------------------------
    // Appointment Information
    // -----------------------------------

    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor("#0f172a")
      .text("Consultation Details");

    doc.moveDown(0.8);

    drawDetail(
      doc,
      "Doctor",
      doctor?.doctorName || "Medical Specialist",
    );

    drawDetail(
      doc,
      "Professional Title",
      doctor?.professionalTitle || "Specialist",
    );

    drawDetail(
      doc,
      "Doctor Registration Number",
      doctor?.licenseNumber || "Not available in record",
    );

    drawDetail(
      doc,
      "Clinic / Medical Center",
      clinic
        ? `${clinic.name}${clinic.address?.city ? `, ${clinic.address.city}` : ""}`
        : "Not specified",
    );

    drawDetail(
      doc,
      "Appointment Date",
      formatDate(appointment.startAt),
    );

    drawDetail(
      doc,
      "Consultation Mode",
      appointment.mode.replaceAll("_", " "),
    );

    drawDivider(doc);

    // -----------------------------------
    // Fee Breakdown
    // -----------------------------------

    doc
      .font("Helvetica-Bold")
      .fontSize(15)
      .fillColor("#0f172a")
      .text("Payment Breakdown");

    doc.moveDown(1);

    const rowY = doc.y;

    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#475569")
      .text("Consultation Fee", 55, rowY);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#0f172a")
      .text(consultationFee, 360, rowY, {
        width: 175,
        align: "right",
      });

    doc.y = rowY + 35;

    doc
      .roundedRect(50, doc.y, 495, 55, 8)
      .fill("#f0fdfa");

    const totalY = doc.y + 18;

    doc
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#115e59")
      .text("TOTAL PAYMENT RECEIVED", 65, totalY);

    doc
      .font("Helvetica-Bold")
      .fontSize(13)
      .fillColor("#0f766e")
      .text(totalPaid, 350, totalY - 2, {
        width: 180,
        align: "right",
      });

    doc.y += 78;

    // -----------------------------------
    // Footer
    // -----------------------------------

    drawDivider(doc);

    doc
      .font("Helvetica-Bold")
      .fontSize(10)
      .fillColor("#0f766e")
      .text("Thank you for using MediBridge.", {
        align: "center",
      });

    doc.moveDown(0.5);

    doc
      .font("Helvetica")
      .fontSize(8)
      .fillColor("#64748b")
      .text(
        "This document is a payment receipt generated from the MediBridge transaction record. It is not a medical prescription or diagnostic report.",
        {
          align: "center",
          width: 470,
        },
      );

    doc.end();
  } catch (error) {
    next(error);
  }
};