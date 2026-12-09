"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Admin", email: "admin@billkaro.io", pass: "Admin@123" },
  { label: "Manager", email: "manager@billkaro.io", pass: "Manager@123" },
  { label: "Viewer", email: "viewer@billkaro.io", pass: "Viewer@123" },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Sign in failed");
        return;
      }
      router.replace("/");
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12">
      <div className="bk-fade-up mx-auto w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-sm font-bold text-white shadow-xs">
            BK
          </div>
          <span className="text-lg font-semibold tracking-tight text-slate-900">
            BillKaro
          </span>
        </div>

        <div className="mt-6 rounded-xl border border-slate-200 bg-white p-7 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-teal-600" />
            <h1 className="text-base font-semibold text-slate-900">
              Sign in to your workspace
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Role-based access control secured with bcrypt and signed HTTP-only
            sessions.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@billkaro.io"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-teal-600 py-2.5 text-sm font-medium text-white transition-all duration-150 hover:bg-teal-700 active:scale-[0.98] disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          {/* Demo Role Switcher */}
          <div className="mt-6 border-t border-slate-200 pt-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Demo Accounts (Fill Credentials)
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.label}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    setError(null);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                >
                  {acc.label}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Admin: full CRUD & reset · Manager: create/edit · Viewer: read-only
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between text-xs text-slate-600">
          <Link href="/pricing" className="hover:text-teal-600">
            View Public Pricing
          </Link>
          <Link href="/register" className="font-medium text-teal-600 hover:text-teal-700">
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}
