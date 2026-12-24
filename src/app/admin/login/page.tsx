"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2, Lock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated) {
          router.replace("/admin");
        }
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#081818] arena-grid-bg px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-3">
          <div className="flex justify-center">
            <BrandLogo size={76} />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#005820]/60 border border-[#E0C040]/40 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#E8CF68]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Portal
            </span>
            <h1 className="text-2xl font-extrabold text-white mt-2">
              Night Life Sports Club
            </h1>
            <p className="text-xs text-white/65">
              Sign in to manage bookings, invoices, payments & pricing
            </p>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-[#E0C040]/30 bg-[#0E2020] p-6 sm:p-8 space-y-5 shadow-2xl"
        >
          {checking ? (
            <div className="py-8 flex items-center justify-center gap-2 text-sm text-white/70">
              <Loader2 className="w-4 h-4 animate-spin text-[#E0C040]" />
              Checking session...
            </div>
          ) : (
            <>
              {error && (
                <div className="rounded-xl border border-red-400/40 bg-red-950/60 px-4 py-3 text-xs text-red-200">
                  {error}
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5"
                >
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter admin email"
                  className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-bold uppercase tracking-wider text-[#E8CF68] mb-1.5"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-white/15 bg-[#081818] px-4 py-3 text-sm text-white placeholder:text-white/35 focus:border-[#E0C040] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#E0C040] hover:bg-[#E8CF68] disabled:opacity-60 px-6 py-3.5 text-sm font-extrabold text-[#081818] transition-colors"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                {loading ? "Signing In..." : "Sign In to Dashboard"}
              </button>
            </>
          )}
        </form>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/65 hover:text-[#E0C040]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Cricket Arena Website
          </Link>
        </div>
      </div>
    </div>
  );
}
