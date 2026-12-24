"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  Save,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  formatCurrency,
  formatHourLabel,
  getTodayDateISO,
} from "@/lib/brand";
import type { Facility, PricingRule } from "@/types/domain";

interface FacilitiesPricingPanelProps {
  facilities: Facility[];
  pricingRules: PricingRule[];
  currencySymbol: string;
  onRefresh: () => Promise<void>;
}

const DAYS = [
  { val: 0, label: "Sun" },
  { val: 1, label: "Mon" },
  { val: 2, label: "Tue" },
  { val: 3, label: "Wed" },
  { val: 4, label: "Thu" },
  { val: 5, label: "Fri" },
  { val: 6, label: "Sat" },
];

export function FacilitiesPricingPanel({
  facilities,
  pricingRules,
  currencySymbol,
  onRefresh,
}: FacilitiesPricingPanelProps) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // New Facility State
  const [newFacName, setNewFacName] = useState("");
  const [newFacSport, setNewFacSport] = useState("Cricket");
  const [newFacRate, setNewFacRate] = useState("4500");
  const [newFacDesc, setNewFacDesc] = useState("");
  const [newFacSoon, setNewFacSoon] = useState(false);
  const [newFacSoonLabel, setNewFacSoonLabel] = useState("");

  // Inline edits per facility
  const [rateEdits, setRateEdits] = useState<Record<string, string>>({});

  const activeBookableFacilities = facilities.filter(
    (f) => f.is_active && f.is_booking_enabled && !f.is_coming_soon
  );

  // New Pricing Rule State
  const [ruleFacilityId, setRuleFacilityId] = useState(
    activeBookableFacilities[0]?.id || facilities[0]?.id || ""
  );
  const [ruleName, setRuleName] = useState("");
  const [ruleDays, setRuleDays] = useState<number[]>([]);
  const [ruleStart, setRuleStart] = useState("18");
  const [ruleEnd, setRuleEnd] = useState("24");
  const [ruleRate, setRuleRate] = useState("6000");

  // Slot Blocker State
  const [blockFacilityId, setBlockFacilityId] = useState(
    facilities.find((f) => !f.is_coming_soon)?.id || facilities[0]?.id || ""
  );
  const [blockDate, setBlockDate] = useState(getTodayDateISO());
  const [blockHour, setBlockHour] = useState("18");
  const [blockReason, setBlockReason] = useState("Maintenance / Private Event");

  async function handleAddFacility(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/facilities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFacName,
          sport_type: newFacSport,
          base_hourly_rate: Number(newFacRate),
          description: newFacDesc,
          is_coming_soon: newFacSoon,
          is_booking_enabled: !newFacSoon,
          coming_soon_price_label: newFacSoonLabel || null,
          specs: ["Floodlit Night Turf", "Enclosed Safety Netting"],
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add facility");
      setNewFacName("");
      setNewFacDesc("");
      setNewFacSoonLabel("");
      setMsg("New facility added successfully.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Failed to add facility");
    } finally {
      setBusy(false);
    }
  }

  async function patchFacility(id: string, patch: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/facilities/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update facility");
      setMsg("Facility updated. Existing bookings preserve their quoted rates.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddRule(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/pricing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facility_id: ruleFacilityId,
          rule_name: ruleName,
          day_of_week: ruleDays.length > 0 ? ruleDays : null,
          start_hour: ruleStart !== "" ? Number(ruleStart) : null,
          end_hour: ruleEnd !== "" ? Number(ruleEnd) : null,
          hourly_rate: Number(ruleRate),
          priority: 20,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add pricing rule");
      setRuleName("");
      setRuleDays([]);
      setMsg("Dynamic hourly rate rule added.");
      await onRefresh();
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Failed to add rule");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteRule(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/admin/pricing/${id}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleSlotBlock(block: boolean) {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/slots/block", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId: blockFacilityId,
          dateStr: blockDate,
          hour: Number(blockHour),
          block,
          reason: blockReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Slot update failed");
      setMsg(
        block
          ? `Blocked ${formatHourLabel(Number(blockHour))} on ${blockDate}.`
          : `Unblocked ${formatHourLabel(Number(blockHour))} on ${blockDate}.`
      );
    } catch (e2) {
      setErr(e2 instanceof Error ? e2.message : "Slot action failed");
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

      {/* Existing Facilities List */}
      <div className="rounded-2xl border border-[#E0C040]/25 bg-[#0E2020] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-white">
            Facilities & Base Hourly Rates
          </h2>
          <span className="text-xs text-[#E8CF68]">
            Historical bookings keep their original quoted rate
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {activeBookableFacilities.map((fac) => {
            const rateVal =
              rateEdits[fac.id] ?? String(fac.base_hourly_rate);

            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-white/10 bg-[#081818] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold uppercase text-[#E0C040]">
                      {fac.sport_type}
                    </div>
                    <div className="text-base font-extrabold text-white">
                      {fac.name}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold bg-[#005820] text-white border border-[#E0C040]/40">
                      <CheckCircle2 className="w-3 h-3" />
                      Booking On
                    </span>
                    <span className="rounded-lg px-2.5 py-1 text-[11px] font-bold bg-white/10 text-white/85">
                      Active
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-white/65 mb-1">
                    Hourly Rate ({currencySymbol})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={rateVal}
                    onChange={(e) =>
                      setRateEdits((prev) => ({
                        ...prev,
                        [fac.id]: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0E2020] px-3 py-2 text-sm font-bold text-[#E0C040]"
                  />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    patchFacility(fac.id, {
                      base_hourly_rate: Number(rateVal),
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] px-4 py-2 text-xs font-extrabold text-[#081818]"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Rate
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add New Facility */}
      <form
        onSubmit={handleAddFacility}
        className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-6 space-y-4"
      >
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#E0C040]" />
          Add New Facility
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={newFacName}
            onChange={(e) => setNewFacName(e.target.value)}
            placeholder="Facility Name"
            className="sm:col-span-2 rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
          />
          <input
            type="text"
            required
            value={newFacSport}
            onChange={(e) => setNewFacSport(e.target.value)}
            placeholder="Sport (e.g. Cricket)"
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
          />
          <input
            type="number"
            required
            min={0}
            value={newFacRate}
            onChange={(e) => setNewFacRate(e.target.value)}
            placeholder="Hourly Rate"
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-[#E0C040] font-bold"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <input
            type="text"
            value={newFacDesc}
            onChange={(e) => setNewFacDesc(e.target.value)}
            placeholder="Short facility description..."
            className="sm:col-span-2 rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
          />
          <label className="inline-flex items-center gap-2 text-xs font-bold text-white/85">
            <input
              type="checkbox"
              checked={newFacSoon}
              onChange={(e) => setNewFacSoon(e.target.checked)}
              className="accent-[#E0C040]"
            />
            Mark as Coming Soon
          </label>
        </div>
        {newFacSoon && (
          <input
            type="text"
            value={newFacSoonLabel}
            onChange={(e) => setNewFacSoonLabel(e.target.value)}
            placeholder="Coming Soon Display Price (e.g. Rs. 4,500 / hr)"
            className="w-full sm:w-96 rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-sm text-white"
          />
        )}
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-[#005820] hover:bg-[#0C7A36] border border-[#E0C040]/50 px-5 py-2.5 text-xs font-extrabold text-white"
        >
          Add Facility
        </button>
      </form>

      {/* Dynamic Day / Time Pricing Rules */}
      <div className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-6 space-y-4">
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#E0C040]" />
          Day & Time-Period Pricing Overrides
        </h3>

        <form onSubmit={handleAddRule} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
            <select
              value={ruleFacilityId}
              onChange={(e) => setRuleFacilityId(e.target.value)}
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
            >
              {activeBookableFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule Name (e.g. Weekend Prime)"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
            />
            <input
              type="number"
              min={0}
              max={23}
              value={ruleStart}
              onChange={(e) => setRuleStart(e.target.value)}
              placeholder="Start Hr (0-23)"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
            />
            <input
              type="number"
              min={1}
              max={24}
              value={ruleEnd}
              onChange={(e) => setRuleEnd(e.target.value)}
              placeholder="End Hr (1-24)"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
            />
            <input
              type="number"
              required
              min={0}
              value={ruleRate}
              onChange={(e) => setRuleRate(e.target.value)}
              placeholder="Hourly Rate"
              className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs font-bold text-[#E0C040]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-white/65">Days (none = all):</span>
            {DAYS.map((d) => {
              const selected = ruleDays.includes(d.val);
              return (
                <button
                  key={d.val}
                  type="button"
                  onClick={() =>
                    setRuleDays((prev) =>
                      selected
                        ? prev.filter((x) => x !== d.val)
                        : [...prev, d.val]
                    )
                  }
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                    selected
                      ? "bg-[#E0C040] text-[#081818]"
                      : "bg-[#081818] text-white/70 border border-white/15"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
            <button
              type="submit"
              disabled={busy}
              className="ml-auto rounded-xl bg-[#E0C040] px-4 py-2 text-xs font-extrabold text-[#081818]"
            >
              Add Pricing Rule
            </button>
          </div>
        </form>

        {pricingRules.length > 0 && (
          <div className="space-y-2 pt-2">
            {pricingRules.map((rule) => {
              const facName =
                facilities.find((f) => f.id === rule.facility_id)?.name ||
                "Facility";
              return (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#081818] px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">
                      {rule.rule_name}
                    </span>{" "}
                    <span className="text-white/55">({facName})</span>
                    <div className="text-white/60">
                      {rule.day_of_week?.length
                        ? rule.day_of_week
                            .map((d) => DAYS.find((x) => x.val === d)?.label)
                            .join(", ")
                        : "All Days"}
                      {rule.start_hour !== null && rule.end_hour !== null
                        ? ` • ${formatHourLabel(rule.start_hour)} – ${formatHourLabel(rule.end_hour)}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-extrabold text-[#E0C040]">
                      {formatCurrency(rule.hourly_rate, currencySymbol)}/hr
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="text-red-300 hover:text-red-200 p-1"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Admin Slot Blocker */}
      <div className="rounded-2xl border border-white/15 bg-[#0E2020] p-4 sm:p-6 space-y-3">
        <h3 className="text-base font-extrabold text-white">
          Manual Slot Blocker (Maintenance / Tournaments)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <select
            value={blockFacilityId}
            onChange={(e) => setBlockFacilityId(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
          >
            {activeBookableFacilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={blockDate}
            onChange={(e) => setBlockDate(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
          />
          <input
            type="number"
            min={0}
            max={23}
            value={blockHour}
            onChange={(e) => setBlockHour(e.target.value)}
            placeholder="Hour (0-23)"
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
          />
          <input
            type="text"
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Block Reason"
            className="rounded-xl border border-white/15 bg-[#081818] px-3 py-2.5 text-xs text-white"
          />
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSlotBlock(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#303858] px-4 py-2 text-xs font-bold text-white"
          >
            <Lock className="w-3.5 h-3.5 text-[#E0C040]" />
            Block Hour
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSlotBlock(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-white"
          >
            <Unlock className="w-3.5 h-3.5 text-[#E0C040]" />
            Unblock Hour
          </button>
        </div>
      </div>
    </div>
  );
}
