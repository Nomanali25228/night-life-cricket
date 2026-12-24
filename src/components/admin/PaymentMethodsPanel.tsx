"use client";

import React, { useState } from "react";
import { Building2, CheckCircle2, Plus, Trash2 } from "lucide-react";
import type { PaymentMethodConfig, PaymentMethodType } from "@/types/domain";

interface PaymentMethodsPanelProps {
  methods: PaymentMethodConfig[];
  onRefresh: () => Promise<void>;
}

export function PaymentMethodsPanel({
  methods,
  onRefresh,
}: PaymentMethodsPanelProps) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const [type, setType] = useState<PaymentMethodType>("bank");
  const [label, setLabel] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [instructions, setInstructions] = useState("");

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/payment-methods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          label: label || (type === "bank" ? bankName || "Bank Account" : type.toUpperCase()),
          bank_name: type === "bank" ? bankName : null,
          account_title: accountTitle,
          account_number: accountNumber || null,
          iban: iban || null,
          mobile_number: mobileNumber || null,
          instructions: instructions || null,
          is_enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add payment method");
      setLabel("");
      setBankName("");
      setAccountTitle("");
      setAccountNumber("");
      setIban("");
      setMobileNumber("");
      setInstructions("");
      setMsg("Payment method added! Enabled methods appear on generated invoices.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Failed to save method");
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(m: PaymentMethodConfig) {
    setBusy(true);
    try {
      await fetch(`/api/admin/payment-methods/${m.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_enabled: !m.is_enabled }),
      });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function removeMethod(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/admin/payment-methods/${id}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {err && (
        <div className="rounded-xl border border-red-400/50 bg-red-950/60 px-4 py-3 text-xs text-red-200">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-[#0C7A36] bg-[#005820]/35 px-4 py-3 text-xs text-[#B8F5CA]">
          {msg}
        </div>
      )}

      <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-white">
            Configured Payment Methods (Manual Transfer Only)
          </h2>
          <p className="text-xs text-white/70">
            Only enabled payment accounts are printed on PDF invoices and
            included in WhatsApp messages. No fake accounts are preloaded.
          </p>
        </div>

        {methods.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#E0C040]/40 bg-[#081818] p-6 text-center text-xs text-white/70">
            No bank or wallet accounts added yet. Add your real Bank, JazzCash,
            or Easypaisa details below.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {methods.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-white/15 bg-[#081818] p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#E0C040]">
                      {m.type}
                    </span>
                    <h3 className="text-sm font-extrabold text-white">
                      {m.label}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleEnabled(m)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                        m.is_enabled
                          ? "bg-[#005820] text-white border border-[#E0C040]/40"
                          : "bg-white/10 text-white/55"
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {m.is_enabled ? "Enabled" : "Disabled"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => removeMethod(m.id)}
                      className="text-red-300 hover:text-red-200 p-1"
                      aria-label="Delete payment method"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="text-xs text-white/80 space-y-0.5">
                  {m.bank_name && <div>Bank: {m.bank_name}</div>}
                  <div>Account Title: {m.account_title}</div>
                  {m.account_number && <div>Account #: {m.account_number}</div>}
                  {m.iban && <div>IBAN: {m.iban}</div>}
                  {m.mobile_number && <div>Mobile: {m.mobile_number}</div>}
                  {m.instructions && (
                    <div className="text-white/60 italic pt-1">
                      {m.instructions}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-6 space-y-4"
      >
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <Building2 className="w-4 h-4 text-[#E0C040]" />
          Add Bank / JazzCash / Easypaisa Account
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Method Type *
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as PaymentMethodType)}
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            >
              <option value="bank">Bank Account</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">Easypaisa</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Display Label *
            </label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Club Bank Account / JazzCash"
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Account Title *
            </label>
            <input
              type="text"
              required
              value={accountTitle}
              onChange={(e) => setAccountTitle(e.target.value)}
              placeholder="Exact account holder title"
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        {type === "bank" ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="Bank Name (e.g. Meezan Bank)"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="Account Number"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
            <input
              type="text"
              value={iban}
              onChange={(e) => setIban(e.target.value)}
              placeholder="IBAN (optional)"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
        ) : (
          <input
            type="text"
            required
            value={mobileNumber}
            onChange={(e) => setMobileNumber(e.target.value)}
            placeholder={`${type === "jazzcash" ? "JazzCash" : "Easypaisa"} Mobile Number`}
            className="w-full sm:w-80 rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
          />
        )}

        <input
          type="text"
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
          placeholder="Additional Payment Instructions (optional)"
          className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
        />

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-5 py-2.5 text-xs font-extrabold text-[#081818]"
        >
          <Plus className="w-4 h-4" />
          Add Payment Method
        </button>
      </form>
    </div>
  );
}
