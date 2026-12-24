"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentCode, setSentCode] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      setSentCode(data.inquiryCode || "RECEIVED");
      setName("");
      setPhone("");
      setEmail("");
      setMessage("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setSubmitting(false);
    }
  }

  if (sentCode) {
    return (
      <div className="rounded-2xl border border-[#0C7A36] bg-[#005820]/30 p-6 space-y-3 text-center">
        <CheckCircle2 className="w-10 h-10 text-[#E0C040] mx-auto" />
        <h3 className="text-lg font-extrabold text-white">
          Inquiry Received!
        </h3>
        {sentCode !== "RECEIVED" && (
          <div className="inline-block rounded-full border border-[#E0C040]/45 bg-[#081818] px-3 py-1 font-mono text-xs font-extrabold text-[#E0C040]">
            {sentCode}
          </div>
        )}
        <p className="text-sm text-white/80">
          Thank you for contacting Night Life Sports Club. Our administration
          team has received your message and will respond shortly.
        </p>
        <button
          type="button"
          onClick={() => setSentCode(null)}
          className="rounded-xl bg-[#E0C040] px-4 py-2 text-xs font-extrabold text-[#081818]"
        >
          Send Another Message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-red-400/40 bg-red-950/50 px-4 py-3 text-sm text-red-200">
          {error}
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5">
            Full Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5">
            WhatsApp / Phone *
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="03XX-XXXXXXX"
            className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5">
          Email (Optional)
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5">
          Message *
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Tell us about your birthday party, event date, restaurant booking, or cricket/padel group request..."
          className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] disabled:opacity-60 px-6 py-3.5 text-sm font-extrabold text-[#081818] transition-colors"
      >
        {submitting ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <Send className="w-4 h-4" />
        )}
        {submitting ? "Sending..." : "Send Inquiry"}
      </button>
    </form>
  );
}
