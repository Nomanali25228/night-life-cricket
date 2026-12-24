"use client";

import React, { useState } from "react";
import { Bell, MailCheck, Save, Settings } from "lucide-react";
import type { AdminSettings, NotificationRecord } from "@/types/domain";

interface SettingsNotificationsPanelProps {
  settings: AdminSettings;
  notifications: NotificationRecord[];
  onRefresh: () => Promise<void>;
}

export function SettingsNotificationsPanel({
  settings,
  notifications,
  onRefresh,
}: SettingsNotificationsPanelProps) {
  const [form, setForm] = useState(settings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          club_name: form.club_name,
          tagline: form.tagline,
          whatsapp_number: form.whatsapp_number,
          contact_phone: form.contact_phone,
          contact_email: form.contact_email,
          address: form.address,
          opening_hour: Number(form.opening_hour),
          closing_hour: Number(form.closing_hour),
          default_advance_percentage: Number(form.default_advance_percentage),
          currency_symbol: form.currency_symbol,
          email_notifications_enabled: form.email_notifications_enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save settings");
      setMsg("Club settings updated successfully.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleTestEmail() {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to: form.contact_email || "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Test email failed");
      setMsg(data.message || "Test email sent successfully!");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Test email failed");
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

      <form
        onSubmit={handleSave}
        className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 sm:p-6 space-y-4"
      >
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Settings className="w-4 h-4 text-[#E0C040]" />
          Club & Arena Settings
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Club Name
            </label>
            <input
              type="text"
              value={form.club_name}
              onChange={(e) => setForm({ ...form, club_name: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Official WhatsApp Number
            </label>
            <input
              type="text"
              value={form.whatsapp_number}
              onChange={(e) =>
                setForm({ ...form, whatsapp_number: e.target.value })
              }
              placeholder="e.g. 0300-XXXXXXX"
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Contact Phone
            </label>
            <input
              type="text"
              value={form.contact_phone}
              onChange={(e) =>
                setForm({ ...form, contact_phone: e.target.value })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Admin Notification Email
            </label>
            <input
              type="email"
              value={form.contact_email}
              onChange={(e) =>
                setForm({ ...form, contact_email: e.target.value })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-white/75 mb-1">
              Venue Address (Appears on Invoices & Contact Page)
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Opening Hour (0-23)
            </label>
            <input
              type="number"
              min={0}
              max={23}
              value={form.opening_hour}
              onChange={(e) =>
                setForm({ ...form, opening_hour: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Closing Hour (1-24)
            </label>
            <input
              type="number"
              min={1}
              max={24}
              value={form.closing_hour}
              onChange={(e) =>
                setForm({ ...form, closing_hour: Number(e.target.value) })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Default Advance % Suggestion
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={form.default_advance_percentage}
              onChange={(e) =>
                setForm({
                  ...form,
                  default_advance_percentage: Number(e.target.value),
                })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-white/75 mb-1">
              Currency Symbol
            </label>
            <input
              type="text"
              value={form.currency_symbol}
              onChange={(e) =>
                setForm({ ...form, currency_symbol: e.target.value })
              }
              className="w-full rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-white/85">
          <input
            type="checkbox"
            checked={form.email_notifications_enabled}
            onChange={(e) =>
              setForm({
                ...form,
                email_notifications_enabled: e.target.checked,
              })
            }
            className="accent-[#E0C040]"
          />
          Enable Email Confirmations & Alerts (requires SMTP env vars)
        </label>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-6 py-3 text-xs font-extrabold text-[#081818]"
          >
            <Save className="w-4 h-4" />
            Save Club Settings
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleTestEmail}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E0C040]/45 bg-[#081818] hover:bg-[#142A2A] px-5 py-3 text-xs font-bold text-[#E8CF68]"
          >
            <MailCheck className="w-4 h-4" />
            Test Gmail Connection
          </button>
        </div>
      </form>

      {/* Notification History */}
      <div className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-6 space-y-3">
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <Bell className="w-4 h-4 text-[#E0C040]" />
          Notification History ({notifications.length})
        </h3>
        {notifications.length === 0 ? (
          <p className="text-xs text-white/60">No notifications recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {notifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-white/10 bg-[#081818] p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#303858] px-2 py-0.5 text-[10px] font-bold uppercase text-[#E8CF68]">
                      {n.channel}
                    </span>
                    <span className="font-bold text-white">
                      {n.subject || n.recipient}
                    </span>
                  </div>
                  <div className="text-white/75">{n.message}</div>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-[10px] font-bold uppercase text-[#E0C040]">
                    {n.status}
                  </span>
                  <div className="text-[10px] text-white/50">
                    {new Date(n.created_at).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
