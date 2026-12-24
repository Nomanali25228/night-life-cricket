"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Search,
  Trash2,
} from "lucide-react";
import { INQUIRY_STATUS_CLASSES } from "@/lib/brand";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";
import type { ContactInquiry, InquiryStatus } from "@/types/domain";
import { INQUIRY_STATUSES } from "@/types/domain";

interface InquiriesPanelProps {
  inquiries: ContactInquiry[];
  clubName: string;
  onRefresh: () => Promise<void>;
}

function formatDateTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Karachi",
  });
}

export function InquiriesPanel({
  inquiries,
  clubName,
  onRefresh,
}: InquiriesPanelProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(() => {
    return {
      total: inquiries.length,
      newCount: inquiries.filter((i) => i.status === "New").length,
      replied: inquiries.filter((i) => i.status === "Replied").length,
      resolved: inquiries.filter((i) => i.status === "Resolved").length,
    };
  }, [inquiries]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return inquiries.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.inquiry_code.toLowerCase().includes(q) ||
        item.full_name.toLowerCase().includes(q) ||
        item.phone.toLowerCase().includes(q) ||
        (item.email || "").toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, searchQuery, statusFilter]);

  async function updateInquiry(
    id: string,
    payload: { status?: InquiryStatus; admin_notes?: string | null },
    isNoteSave = false
  ) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update inquiry");
      if (isNoteSave) {
        setSavedNoteId(id);
        setTimeout(() => setSavedNoteId(null), 2000);
      }
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update inquiry");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteInquiry(id: string) {
    setError(null);
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/inquiries/${id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete inquiry");
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete inquiry");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Inquiries", value: counts.total, cls: "text-white" },
          { label: "New / Unread", value: counts.newCount, cls: "text-[#E0C040]" },
          { label: "Replied", value: counts.replied, cls: "text-[#A7F3C0]" },
          { label: "Resolved", value: counts.resolved, cls: "text-[#E8CF68]" },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-[#E0C040]/20 bg-[#0E2020] p-4 space-y-1"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-white/60">
              {card.label}
            </div>
            <div className={`text-2xl font-extrabold ${card.cls}`}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-white/40 absolute left-3 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Inquiry ID, Name, Phone, Email, or Message..."
            className="w-full rounded-xl border border-white/15 bg-[#081818] pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-white/40 focus:border-[#E0C040] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white focus:border-[#E0C040] focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          {INQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0E2020] p-10 text-center space-y-2">
          <MessageSquare className="w-8 h-8 text-[#E0C040]/70 mx-auto" />
          <div className="text-sm font-bold text-white">
            No contact inquiries found
          </div>
          <p className="text-xs text-white/60">
            Messages submitted via the Contact Us page (“Send Us a Message”)
            appear here automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => {
            const waNum = normalizeWhatsAppNumber(item.phone);
            const replyText = encodeURIComponent(
              `Hello ${item.full_name}!\n\nThank you for contacting ${clubName} regarding your inquiry (${item.inquiry_code}).\n\n`
            );
            const currentNote =
              notesDraft[item.id] !== undefined
                ? notesDraft[item.id]
                : item.admin_notes || "";
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[#E0C040]/20 bg-[#0E2020] p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#E0C040]">
                        {item.inquiry_code}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          INQUIRY_STATUS_CLASSES[item.status]
                        }`}
                      >
                        {item.status}
                      </span>
                      <span className="text-[11px] text-white/55">
                        {formatDateTime(item.created_at)}
                      </span>
                    </div>

                    <div className="text-base font-extrabold text-white">
                      {item.full_name}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/75">
                      <a
                        href={`tel:${item.phone}`}
                        className="inline-flex items-center gap-1 hover:text-[#E0C040]"
                      >
                        <Phone className="w-3.5 h-3.5 text-[#E0C040]" />
                        {item.phone}
                      </a>
                      {item.email && (
                        <a
                          href={`mailto:${item.email}`}
                          className="inline-flex items-center gap-1 hover:text-[#E0C040]"
                        >
                          <Mail className="w-3.5 h-3.5 text-[#E0C040]" />
                          {item.email}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={item.status}
                      disabled={isBusy}
                      onChange={(e) =>
                        updateInquiry(item.id, {
                          status: e.target.value as InquiryStatus,
                        })
                      }
                      aria-label={`Status for ${item.full_name}`}
                      className="rounded-xl border border-[#E0C040]/40 bg-[#081818] px-3 py-2 text-xs font-bold text-white focus:border-[#E0C040] focus:outline-none"
                    >
                      {INQUIRY_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {waNum && (
                      <a
                        href={`https://wa.me/${waNum}?text=${replyText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040]/45 px-3.5 py-2 text-xs font-extrabold text-white"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#E0C040]" />
                        WhatsApp Reply
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => deleteInquiry(item.id)}
                      title="Delete Inquiry"
                      className="inline-flex items-center justify-center rounded-xl border border-red-400/30 bg-red-950/30 hover:bg-red-950/60 p-2 text-red-200 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Message Body */}
                <div className="rounded-xl border border-white/10 bg-[#081818] p-3.5 text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
                  {item.message}
                </div>

                {/* Admin Notes */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={currentNote}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({
                        ...prev,
                        [item.id]: e.target.value,
                      }))
                    }
                    placeholder="Add internal admin note (e.g., quoted price, callback time)..."
                    className="flex-1 rounded-xl border border-white/15 bg-[#081818] px-3 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() =>
                      updateInquiry(
                        item.id,
                        { admin_notes: currentNote },
                        true
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E0C040]/40 bg-[#142A2A] hover:bg-[#1B3737] px-4 py-2 text-xs font-bold text-[#E8CF68] disabled:opacity-50"
                  >
                    {savedNoteId === item.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#A7F3C0]" />
                        Saved
                      </>
                    ) : (
                      "Save Note"
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
