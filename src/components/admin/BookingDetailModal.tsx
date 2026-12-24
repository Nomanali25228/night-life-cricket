"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileText,
  History,
  ImagePlus,
  Loader2,
  MessageCircle,
  Pencil,
  RefreshCw,
  Share2,
  ShieldCheck,
  X,
  XCircle,
} from "lucide-react";
import {
  INVOICE_STATUS_CLASSES,
  MANDATORY_INVOICE_INSTRUCTION,
  STATUS_BADGE_CLASSES,
  formatBookingDate,
  formatCurrency,
  formatTimeRange,
} from "@/lib/brand";
import {
  buildWhatsAppChatUrl,
  buildWhatsAppInvoiceMessage,
} from "@/lib/whatsapp";
import type {
  BookingStatus,
  BookingWithDetails,
  InvoiceRecord,
  PaymentMethodConfig,
  RecordedPaymentMethod,
} from "@/types/domain";
import { BOOKING_STATUSES } from "@/types/domain";

interface BookingDetailModalProps {
  booking: BookingWithDetails;
  paymentMethods: PaymentMethodConfig[];
  currencySymbol: string;
  defaultAdvancePct: number;
  initialTab?: "invoice" | "screenshot" | "edit" | "history";
  onClose: () => void;
  onUpdated: (updated: BookingWithDetails) => void;
}

export function BookingDetailModal({
  booking: initialBooking,
  paymentMethods,
  currencySymbol,
  defaultAdvancePct,
  initialTab = "invoice",
  onClose,
  onUpdated,
}: BookingDetailModalProps) {
  const [booking, setBooking] = useState<BookingWithDetails>(initialBooking);
  const [tab, setTab] = useState(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Invoice generation state
  const suggestedAdvance =
    booking.advance_required > 0
      ? booking.advance_required
      : Math.round((booking.total_amount * (defaultAdvancePct || 25)) / 100);
  const [advanceInput, setAdvanceInput] = useState<string>(
    String(suggestedAdvance)
  );
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(
    booking.invoices[0]?.id || ""
  );
  const [showPdfPreview, setShowPdfPreview] = useState(false);
  const [whatsappFallbackInfo, setWhatsappFallbackInfo] = useState<{
    filename: string;
    chatUrl: string;
    message: string;
  } | null>(null);

  // Screenshot upload state
  const [ssFile, setSsFile] = useState<File | null>(null);
  const [ssClaimedAmount, setSsClaimedAmount] = useState(
    String(booking.advance_required || "")
  );
  const [ssRef, setSsRef] = useState("");
  const [ssNotes, setSsNotes] = useState("");

  // Advance payment verification state
  const [verifyScreenshotId, setVerifyScreenshotId] = useState<string>("");
  const [verifyAmount, setVerifyAmount] = useState<string>(
    String(
      booking.advance_required > 0
        ? booking.advance_required
        : booking.remaining_amount
    )
  );
  const [verifyMethod, setVerifyMethod] =
    useState<RecordedPaymentMethod>("Bank Transfer");
  const [verifyRef, setVerifyRef] = useState("");
  const [confirmAfterVerify, setConfirmAfterVerify] = useState(true);

  // Edit / Cancel booking state
  const [editDate, setEditDate] = useState(booking.booking_date);
  const [editStartHour, setEditStartHour] = useState(String(booking.start_hour));
  const [editDuration, setEditDuration] = useState(
    String(booking.duration_hours)
  );
  const [editStatus, setEditStatus] = useState<BookingStatus>(booking.status);
  const [editNotes, setEditNotes] = useState(booking.notes || "");
  const [cancelReason, setCancelReason] = useState("");

  const activeInvoice: InvoiceRecord | undefined = useMemo(
    () =>
      booking.invoices.find((i) => i.id === selectedInvoiceId) ||
      booking.invoices[0],
    [booking.invoices, selectedInvoiceId]
  );

  const parsedAdvance = Number(advanceInput);
  const advanceValid =
    Number.isFinite(parsedAdvance) &&
    parsedAdvance >= 0 &&
    parsedAdvance <= booking.total_amount;
  const computedRemainingPreview = advanceValid
    ? Math.max(0, booking.total_amount - parsedAdvance)
    : booking.total_amount;

  const enabledPaymentMethods = useMemo(
    () => paymentMethods.filter((m) => m.is_enabled),
    [paymentMethods]
  );

  function syncBooking(next: BookingWithDetails) {
    setBooking(next);
    onUpdated(next);
    if (next.invoices[0]) {
      setSelectedInvoiceId(next.invoices[0].id);
    }
  }

  async function refreshBooking() {
    const res = await fetch(`/api/admin/bookings/${booking.id}`, {
      cache: "no-store",
    });
    const data = await res.json();
    if (res.ok && data.booking) {
      syncBooking(data.booking);
    }
  }

  async function handleGenerateInvoice(
    invoiceType: "advance_invoice" | "final_receipt" = "advance_invoice"
  ) {
    setError(null);
    setNotice(null);
    if (invoiceType === "advance_invoice" && !advanceValid) {
      setError(
        `Advance required must be between 0 and ${formatCurrency(
          booking.total_amount,
          currencySymbol
        )}.`
      );
      return;
    }

    setBusy(true);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}/invoices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          advanceRequired:
            invoiceType === "advance_invoice" ? parsedAdvance : undefined,
          invoiceType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "PDF generation failed");
      if (data.booking) {
        syncBooking(data.booking);
      }
      if (data.invoice?.id) {
        setSelectedInvoiceId(data.invoice.id);
      }
      setShowPdfPreview(true);
      setNotice(
        `PDF ${
          invoiceType === "final_receipt" ? "Receipt" : "Invoice"
        } (${data.invoice.invoice_number}) generated and saved securely.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "PDF invoice generation failed. Please retry."
      );
    } finally {
      setBusy(false);
    }
  }

  async function updateInvoiceShareStatus(
    invoiceId: string,
    status: "Shared" | "Sent"
  ) {
    const res = await fetch(`/api/admin/invoices/${invoiceId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshBooking();
    }
  }

  async function handleSendOnWhatsApp(invoice: InvoiceRecord) {
    setError(null);
    setNotice(null);
    setWhatsappFallbackInfo(null);
    setBusy(true);

    try {
      const pdfRes = await fetch(`/api/admin/invoices/${invoice.id}/pdf`, {
        cache: "no-store",
      });
      if (!pdfRes.ok) {
        throw new Error(
          "Could not retrieve PDF file. Please regenerate the invoice."
        );
      }

      const blob = await pdfRes.blob();
      const filename =
        invoice.pdf_filename || `${invoice.invoice_number}.pdf`;
      const pdfFile = new File([blob], filename, { type: "application/pdf" });

      const message = buildWhatsAppInvoiceMessage(
        booking,
        invoice,
        paymentMethods,
        currencySymbol
      );
      const chatUrl = buildWhatsAppChatUrl(
        booking.customer.whatsapp_number,
        message
      );

      // Copy message text to clipboard as a convenience
      try {
        await navigator.clipboard.writeText(message);
      } catch {
        // Ignore clipboard denial on non-focused contexts
      }

      // Check true Web Share API file attachment capability (Android/iOS)
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };

      if (
        typeof nav.share === "function" &&
        typeof nav.canShare === "function" &&
        nav.canShare({ files: [pdfFile] })
      ) {
        try {
          await nav.share({
            files: [pdfFile],
            title: `${booking.booking_code} — ${invoice.invoice_number}`,
            text: message,
          });
          await updateInvoiceShareStatus(invoice.id, "Shared");
          setWhatsappFallbackInfo({ filename, chatUrl, message });
          setNotice(
            "Native PDF share sheet opened! Review the attachment and message in WhatsApp, press SEND, then click 'Confirm Marked as Sent' below."
          );
          return;
        } catch (shareErr) {
          // If user cancelled share sheet, don't force fallback download unless needed
          if (
            shareErr instanceof Error &&
            shareErr.name === "AbortError"
          ) {
            setNotice("Share cancelled. No invoice was sent.");
            return;
          }
        }
      }

      // Honest Fallback when browser/desktop cannot attach a PDF file directly to WhatsApp:
      // 1. Download PDF to device so it is immediately ready
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

      // 2. Open the exact customer's WhatsApp chat with prepared message
      window.open(chatUrl, "_blank", "noopener,noreferrer");

      await updateInvoiceShareStatus(invoice.id, "Shared");
      setWhatsappFallbackInfo({ filename, chatUrl, message });
      setNotice(
        "Direct PDF auto-attachment is not supported by this browser. The PDF has been downloaded and the customer's WhatsApp chat was opened — attach the downloaded PDF and press Send manually."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to prepare WhatsApp share."
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadScreenshot(e: React.FormEvent) {
    e.preventDefault();
    if (!ssFile) {
      setError("Please select a screenshot image file.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const fd = new FormData();
      fd.append("file", ssFile);
      if (ssClaimedAmount) fd.append("claimedAmount", ssClaimedAmount);
      if (ssRef) fd.append("transactionReference", ssRef);
      if (ssNotes) fd.append("notes", ssNotes);

      const res = await fetch(
        `/api/admin/bookings/${booking.id}/screenshots`,
        {
          method: "POST",
          body: fd,
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Screenshot upload failed");
      syncBooking(data.booking);
      setVerifyScreenshotId(data.screenshot.id);
      if (ssClaimedAmount) setVerifyAmount(ssClaimedAmount);
      if (ssRef) setVerifyRef(ssRef);
      setSsFile(null);
      setNotice(
        "Screenshot uploaded! Note: Payment is still pending until you manually verify and approve it below."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleVerifyPayment(decision: "verify" | "reject") {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(
        `/api/admin/bookings/${booking.id}/verify-payment`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            screenshotId: verifyScreenshotId || undefined,
            decision,
            amount: decision === "verify" ? Number(verifyAmount) : undefined,
            paymentMethod: verifyMethod,
            transactionReference: verifyRef || undefined,
            confirmBooking: confirmAfterVerify,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      syncBooking(data.booking);
      setNotice(
        decision === "verify"
          ? "Advance payment verified and recorded! Remaining balance updated."
          : "Screenshot marked as rejected."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdits(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: editStatus,
          notes: editNotes,
          bookingDate: editDate,
          startHour: Number(editStartHour),
          durationHours: Number(editDuration),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save edits");
      syncBooking(data.booking);
      setNotice("Booking updated successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleQuickStatus(
    nextStatus: BookingStatus,
    reason?: string
  ) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/bookings/${booking.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          cancelledReason: reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update status");
      syncBooking(data.booking);
      setEditStatus(data.booking.status);
      setNotice(`Booking marked as ${nextStatus}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-4xl max-h-[95vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-[#E0C040]/40 bg-[#081818] text-white shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 bg-[#0E2020] px-4 py-4 sm:px-6">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm sm:text-base font-extrabold text-[#E0C040]">
                {booking.booking_code}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                  STATUS_BADGE_CLASSES[booking.status]
                }`}
              >
                {booking.status}
              </span>
            </div>
            <div className="text-xs sm:text-sm text-white/80 truncate">
              <strong>{booking.customer.full_name}</strong> •{" "}
              {booking.customer.whatsapp_number} •{" "}
              {booking.facility_name_snapshot}
            </div>
            <div className="text-xs text-[#E8CF68]">
              {formatBookingDate(booking.booking_date)} •{" "}
              {formatTimeRange(booking.start_hour, booking.duration_hours)} (
              {booking.duration_hours} hr)
            </div>
          </div>

          <button
            type="button"
            aria-label="Close booking details"
            onClick={onClose}
            className="shrink-0 rounded-xl border border-white/15 bg-[#081818] p-2 text-white/75 hover:text-[#E0C040]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Financial Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#0B1C1C] px-4 py-3 sm:px-6 border-b border-white/10 text-xs">
          <div>
            <div className="text-white/55">Total Amount</div>
            <div className="font-extrabold text-white text-sm">
              {formatCurrency(booking.total_amount, currencySymbol)}
            </div>
          </div>
          <div>
            <div className="text-white/55">Advance Required</div>
            <div className="font-extrabold text-[#E8CF68] text-sm">
              {formatCurrency(booking.advance_required, currencySymbol)}
            </div>
          </div>
          <div>
            <div className="text-white/55">Total Paid</div>
            <div className="font-extrabold text-[#A7F3C0] text-sm">
              {formatCurrency(
                booking.advance_paid + booking.venue_paid,
                currencySymbol
              )}
            </div>
          </div>
          <div>
            <div className="text-white/55">Remaining Balance</div>
            <div className="font-extrabold text-[#E0C040] text-sm">
              {formatCurrency(booking.remaining_amount, currencySymbol)}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto gap-1.5 border-b border-white/10 bg-[#0E2020] px-4 py-2.5 sm:px-6 shrink-0">
          {[
            { id: "invoice", label: "Invoice & WhatsApp", icon: FileText },
            { id: "screenshot", label: "Verify Screenshot", icon: ImagePlus },
            { id: "edit", label: "Edit / Cancel", icon: Pencil },
            { id: "history", label: "Audit Log", icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-[#E0C040] text-[#081818]"
                    : "bg-[#081818] text-white/80 hover:text-[#E0C040] border border-white/10"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-3 text-xs sm:text-sm text-red-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-300" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 rounded-xl border border-[#0C7A36] bg-[#005820]/35 px-4 py-3 text-xs sm:text-sm text-[#B8F5CA]">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#E0C040]" />
              <span>{notice}</span>
            </div>
          )}

          {/* TAB 1: INVOICE CREATION + PDF PREVIEW + WHATSAPP SHARING */}
          {tab === "invoice" && (
            <div className="space-y-6">
              {/* Invoice Builder Form */}
              <div className="rounded-2xl border border-[#E0C040]/30 bg-[#0E2020] p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-white">
                    Create / Regenerate Advance Invoice PDF
                  </h3>
                  <span className="text-xs text-[#E8CF68]">
                    {enabledPaymentMethods.length} enabled payment method(s)
                  </span>
                </div>

                {enabledPaymentMethods.length === 0 && (
                  <div className="rounded-xl border border-[#E0C040]/40 bg-[#E0C040]/10 p-3 text-xs text-[#E8CF68]">
                    Tip: No bank / JazzCash / Easypaisa payment methods are
                    enabled yet. Add your real account details in{" "}
                    <strong>Payment Settings</strong> so they appear on the
                    invoice PDF and WhatsApp message.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-bold uppercase text-white/75 mb-1.5">
                      Advance Payment Required ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={booking.total_amount}
                      value={advanceInput}
                      onChange={(e) => setAdvanceInput(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm font-extrabold text-[#E0C040] focus:border-[#E0C040] focus:outline-none"
                    />
                    <div className="flex gap-1.5 mt-2">
                      {[20, 25, 50].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() =>
                            setAdvanceInput(
                              String(Math.round((booking.total_amount * pct) / 100))
                            )
                          }
                          className="rounded-lg border border-white/15 bg-[#081818] px-2.5 py-1 text-[11px] font-bold text-white/80 hover:border-[#E0C040]"
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#081818] p-3.5 space-y-1">
                    <div className="text-[11px] text-white/60">
                      Invoice Summary Preview
                    </div>
                    <div className="flex justify-between text-xs">
                      <span>Total:</span>
                      <strong>
                        {formatCurrency(booking.total_amount, currencySymbol)}
                      </strong>
                    </div>
                    <div className="flex justify-between text-xs text-[#E8CF68]">
                      <span>Advance:</span>
                      <strong>
                        {advanceValid
                          ? formatCurrency(parsedAdvance, currencySymbol)
                          : "Invalid"}
                      </strong>
                    </div>
                    <div className="flex justify-between text-xs text-[#A7F3C0] border-t border-white/10 pt-1">
                      <span>Remaining:</span>
                      <strong>
                        {formatCurrency(computedRemainingPreview, currencySymbol)}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy || !advanceValid || booking.status === "Cancelled"}
                    onClick={() => handleGenerateInvoice("advance_invoice")}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] disabled:opacity-50 px-5 py-3.5 text-sm font-extrabold text-[#081818]"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : booking.invoices.length > 0 ? (
                      <RefreshCw className="w-4 h-4" />
                    ) : (
                      <FileText className="w-4 h-4" />
                    )}
                    {booking.invoices.length > 0
                      ? "Regenerate Invoice PDF"
                      : "Generate PDF Invoice"}
                  </button>
                </div>

                <div className="text-[11px] text-white/65 border-t border-white/10 pt-3">
                  <strong>Mandatory PDF Instruction Included:</strong>{" "}
                  {MANDATORY_INVOICE_INSTRUCTION}
                </div>
              </div>

              {/* Generated Invoice Versions & WhatsApp Handoff */}
              {booking.invoices.length > 0 && activeInvoice && (
                <div className="rounded-2xl border border-[#0C7A36] bg-[#0E2020] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase text-[#E0C040]">
                        Active Document (Version {activeInvoice.version})
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="font-mono text-sm font-extrabold text-white">
                          {activeInvoice.invoice_number}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                            INVOICE_STATUS_CLASSES[activeInvoice.status]
                          }`}
                        >
                          {activeInvoice.status}
                        </span>
                      </div>
                    </div>

                    {booking.invoices.length > 1 && (
                      <select
                        value={activeInvoice.id}
                        onChange={(e) => setSelectedInvoiceId(e.target.value)}
                        className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2 text-xs font-bold text-white"
                      >
                        {booking.invoices.map((inv) => (
                          <option key={inv.id} value={inv.id}>
                            v{inv.version} — {inv.invoice_number} (
                            {inv.invoice_type === "final_receipt"
                              ? "Final Receipt"
                              : "Advance Invoice"}
                            )
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  {/* Primary Action Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowPdfPreview((p) => !p)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#E0C040]/40 bg-[#081818] hover:bg-[#142A2A] px-4 py-3 text-xs font-bold text-white"
                    >
                      <FileText className="w-4 h-4 text-[#E0C040]" />
                      {showPdfPreview ? "Hide PDF Preview" : "Preview PDF"}
                    </button>

                    <a
                      href={`/api/admin/invoices/${activeInvoice.id}/pdf?download=1`}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#081818] hover:bg-[#142A2A] px-4 py-3 text-xs font-bold text-white"
                    >
                      <Download className="w-4 h-4 text-[#E0C040]" />
                      Download PDF
                    </a>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSendOnWhatsApp(activeInvoice)}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040] px-4 py-3 text-xs font-extrabold text-white shadow-lg"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <MessageCircle className="w-4 h-4 text-[#E0C040]" />
                      )}
                      SEND INVOICE ON WHATSAPP
                    </button>
                  </div>

                  {/* Honest WhatsApp Attachment / Fallback Control Panel */}
                  {whatsappFallbackInfo && (
                    <div className="rounded-xl border border-[#E0C040] bg-[#081818] p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-extrabold text-[#E0C040] uppercase">
                          WhatsApp Handoff Checklist (Manual Final Send)
                        </div>
                        {activeInvoice.status !== "Sent" && (
                          <button
                            type="button"
                            onClick={() =>
                              updateInvoiceShareStatus(activeInvoice.id, "Sent")
                            }
                            className="shrink-0 rounded-lg bg-[#E0C040] px-3 py-1.5 text-[11px] font-extrabold text-[#081818]"
                          >
                            Confirm Marked as Sent
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-white/80 leading-relaxed">
                        Customer WhatsApp:{" "}
                        <strong>{booking.customer.whatsapp_number}</strong> •
                        PDF File:{" "}
                        <code className="text-[#E8CF68]">
                          {whatsappFallbackInfo.filename}
                        </code>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <a
                          href={whatsappFallbackInfo.chatUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#005820] px-3 py-2 text-xs font-bold text-white"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Open Customer WhatsApp Chat
                        </a>
                        <a
                          href={`/api/admin/invoices/${activeInvoice.id}/pdf?download=1`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0C040]/40 px-3 py-2 text-xs font-bold text-[#E8CF68]"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          Re-Download PDF to Attach
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            navigator.clipboard?.writeText(
                              whatsappFallbackInfo.message
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-bold text-white/85"
                        >
                          <ClipboardCopy className="w-3.5 h-3.5" />
                          Copy Message Text
                        </button>
                      </div>
                    </div>
                  )}

                  {showPdfPreview && (
                    <div className="rounded-xl overflow-hidden border border-[#E0C040]/30 bg-white">
                      <iframe
                        title={`PDF Preview ${activeInvoice.invoice_number}`}
                        src={`/api/admin/invoices/${activeInvoice.id}/pdf`}
                        className="w-full h-[440px]"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PAYMENT SCREENSHOT UPLOAD & MANUAL VERIFICATION */}
          {tab === "screenshot" && (
            <div className="space-y-6">
              <form
                onSubmit={handleUploadScreenshot}
                className="rounded-2xl border border-[#E0C040]/30 bg-[#0E2020] p-4 sm:p-5 space-y-4"
              >
                <h3 className="text-base font-extrabold text-white">
                  Upload Customer Payment Screenshot
                </h3>
                <p className="text-xs text-white/70">
                  Uploading a screenshot attaches it for review. It does{" "}
                  <strong>not</strong> mark the payment as verified until you
                  approve it below.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-white/80 mb-1">
                      Screenshot Image (PNG/JPG/WEBP) *
                    </label>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      required
                      onChange={(e) => setSsFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-white file:mr-3 file:rounded-lg file:border-0 file:bg-[#E0C040] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[#081818]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-white/80 mb-1">
                      Claimed Amount ({currencySymbol})
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={ssClaimedAmount}
                      onChange={(e) => setSsClaimedAmount(e.target.value)}
                      placeholder="e.g. 1000"
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-white/80 mb-1">
                      Transaction / TID Reference
                    </label>
                    <input
                      type="text"
                      value={ssRef}
                      onChange={(e) => setSsRef(e.target.value)}
                      placeholder="e.g. TXN-98421"
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={ssNotes}
                    onChange={(e) => setSsNotes(e.target.value)}
                    placeholder="Optional notes about sender account..."
                    className="flex-1 rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-5 py-2.5 text-xs font-extrabold text-[#081818]"
                  >
                    <ImagePlus className="w-4 h-4" />
                    Upload Screenshot
                  </button>
                </div>
              </form>

              {/* Uploaded Screenshots List */}
              {booking.screenshots.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#E0C040]">
                    Attached Screenshots ({booking.screenshots.length})
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {booking.screenshots.map((ss) => (
                      <div
                        key={ss.id}
                        className={`rounded-2xl border p-3 space-y-2.5 bg-[#0E2020] ${
                          verifyScreenshotId === ss.id
                            ? "border-[#E0C040]"
                            : "border-white/15"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold truncate text-white">
                            {ss.file_name}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              ss.verification_status === "verified"
                                ? "bg-[#005820] text-[#B8F5CA]"
                                : ss.verification_status === "rejected"
                                ? "bg-red-950 text-red-300"
                                : "bg-[#E0C040]/20 text-[#E0C040]"
                            }`}
                          >
                            {ss.verification_status}
                          </span>
                        </div>
                        <a
                          href={`/api/admin/screenshots/${ss.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block rounded-xl overflow-hidden bg-[#081818] border border-white/10"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={`/api/admin/screenshots/${ss.id}`}
                            alt={ss.file_name}
                            className="allow-image-interaction w-full h-44 object-contain"
                          />
                        </a>
                        <div className="flex items-center justify-between text-[11px] text-white/70">
                          <span>
                            Claimed:{" "}
                            {ss.claimed_amount != null
                              ? formatCurrency(ss.claimed_amount, currencySymbol)
                              : "N/A"}
                          </span>
                          {ss.verification_status === "pending" && (
                            <button
                              type="button"
                              onClick={() => {
                                setVerifyScreenshotId(ss.id);
                                if (ss.claimed_amount != null) {
                                  setVerifyAmount(String(ss.claimed_amount));
                                }
                                if (ss.transaction_reference) {
                                  setVerifyRef(ss.transaction_reference);
                                }
                              }}
                              className="rounded-lg bg-[#E0C040] px-2.5 py-1 text-[11px] font-extrabold text-[#081818]"
                            >
                              Select to Verify
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Manual Advance Verification Box */}
              {booking.remaining_amount > 0 && booking.status !== "Cancelled" && (
                <div className="rounded-2xl border border-[#0C7A36] bg-[#005820]/20 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#E0C040]" />
                    <h3 className="text-base font-extrabold text-white">
                      Verify & Mark Advance Received
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-white/80 mb-1">
                        Verified Amount Received *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={booking.remaining_amount}
                        value={verifyAmount}
                        onChange={(e) => setVerifyAmount(e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm font-bold text-[#E0C040]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-white/80 mb-1">
                        Payment Method *
                      </label>
                      <select
                        value={verifyMethod}
                        onChange={(e) =>
                          setVerifyMethod(
                            e.target.value as RecordedPaymentMethod
                          )
                        }
                        className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                      >
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="JazzCash">JazzCash</option>
                        <option value="Easypaisa">Easypaisa</option>
                        <option value="Cash">Cash</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-white/80 mb-1">
                        Transaction Reference
                      </label>
                      <input
                        type="text"
                        value={verifyRef}
                        onChange={(e) => setVerifyRef(e.target.value)}
                        placeholder="TID / IBFT Ref"
                        className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                      />
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/85">
                    <input
                      type="checkbox"
                      checked={confirmAfterVerify}
                      onChange={(e) => setConfirmAfterVerify(e.target.checked)}
                      className="rounded accent-[#E0C040]"
                    />
                    Automatically set booking status to Confirmed upon advance
                    verification
                  </label>

                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleVerifyPayment("verify")}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040] px-5 py-3 text-xs font-extrabold text-white"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#E0C040]" />
                      Verify & Mark Advance Received
                    </button>

                    {verifyScreenshotId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleVerifyPayment("reject")}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-xs font-bold text-red-200"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject Selected Screenshot
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EDIT / CONFIRM / CANCEL BOOKING */}
          {tab === "edit" && (
            <div className="space-y-5">
              <form
                onSubmit={handleSaveEdits}
                className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-5 space-y-4"
              >
                <h3 className="text-base font-extrabold text-white">
                  Edit Booking Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-white/75 mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={editDate}
                      onChange={(e) => setEditDate(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-white/75 mb-1">
                      Start Hour (0-23)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={23}
                      value={editStartHour}
                      onChange={(e) => setEditStartHour(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-white/75 mb-1">
                      Duration (hrs)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={12}
                      value={editDuration}
                      onChange={(e) => setEditDuration(e.target.value)}
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-white/75 mb-1">
                      Status
                    </label>
                    <select
                      value={editStatus}
                      onChange={(e) =>
                        setEditStatus(e.target.value as BookingStatus)
                      }
                      className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                    >
                      {BOOKING_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-white/75 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
                  />
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-[#E0C040] px-5 py-2.5 text-xs font-extrabold text-[#081818]"
                  >
                    Save Changes
                  </button>
                  {booking.status !== "Confirmed" &&
                    booking.status !== "Cancelled" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleQuickStatus("Confirmed")}
                        className="rounded-xl bg-[#005820] border border-[#E0C040]/50 px-5 py-2.5 text-xs font-bold text-white"
                      >
                        Confirm Booking Now
                      </button>
                    )}
                </div>
              </form>

              {booking.status !== "Cancelled" && (
                <div className="rounded-2xl border border-red-400/30 bg-red-950/25 p-4 space-y-3">
                  <div className="text-sm font-bold text-red-200">
                    Cancel Booking & Reopen Time Slots
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Cancellation reason (optional)"
                      className="flex-1 rounded-xl border border-red-400/30 bg-[#081818] px-3 py-2 text-sm text-white"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleQuickStatus(
                          "Cancelled",
                          cancelReason || "Cancelled by admin"
                        )
                      }
                      className="rounded-xl bg-red-700 hover:bg-red-600 px-5 py-2.5 text-xs font-extrabold text-white"
                    >
                      Cancel Booking
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: PAYMENT & ACTIVITY AUDIT LOG */}
          {tab === "history" && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-white/10 bg-[#0E2020] p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0C040]">
                  Payment History ({booking.payments.length})
                </h3>
                {booking.payments.length === 0 ? (
                  <p className="text-xs text-white/60">
                    No verified payments recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {booking.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#081818] p-3 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {p.payment_stage.toUpperCase()} • {p.payment_method}
                          </div>
                          <div className="text-white/60">
                            {new Date(p.verified_at).toLocaleString()} •{" "}
                            {p.transaction_reference || "No ref"} • By{" "}
                            {p.verified_by}
                          </div>
                        </div>
                        <span className="font-extrabold text-[#A7F3C0] text-sm">
                          {formatCurrency(p.amount, currencySymbol)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#0E2020] p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#E0C040]">
                  Booking Activity Log ({booking.activity_logs.length})
                </h3>
                {booking.activity_logs.length === 0 ? (
                  <p className="text-xs text-white/60">
                    No activity logs available.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {booking.activity_logs.map((log) => (
                      <div
                        key={log.id}
                        className="rounded-xl border border-white/10 bg-[#081818] p-3 text-xs flex flex-wrap justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {log.action}
                          </div>
                          <div className="text-white/55">Actor: {log.actor}</div>
                        </div>
                        <div className="text-white/55">
                          {new Date(log.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
