"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  fetchIncomeEntries,
  fetchClassIncomeEntries,
  fetchProductSaleEntries,
  fetchExtraExpenseEntries,
  fetchHeadOfficeExpenseEntries,
} from "@/lib/firestoreService";
import {
  ClassIncomeEntry,
  ExtraExpenseEntry,
  HeadOfficeExpenseEntry,
  IncomeEntry,
  ProductSaleEntry,
} from "@/types";

// Stored locally so the CEO's deduction value survives page reloads
// without touching any shared Firestore collection.
const DEDUCTION_STORAGE_KEY = "branch_dashboard_ceo_deduction";

type RangeKey = "allTime" | "thisYear" | "thisMonth" | "today";

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "allTime", label: "All Time" },
  { key: "thisYear", label: "This Year" },
  { key: "thisMonth", label: "This Month" },
  { key: "today", label: "Today" },
];

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getRangeStart(range: RangeKey): string | null {
  const now = new Date();
  if (range === "today") return toDateStr(now);
  if (range === "thisMonth") return toDateStr(new Date(now.getFullYear(), now.getMonth(), 1));
  if (range === "thisYear") return `${now.getFullYear()}-01-01`;
  return null;
}

function formatMoney(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}$${Math.abs(Math.round(value)).toLocaleString()}`;
}

/** Smoothly animates a number from its previous value to `target`. */
function useCountUp(target: number, duration = 1200): number {
  const [display, setDisplay] = useState(0);
  const fromRef = useRef(0);

  useEffect(() => {
    const from = fromRef.current;
    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      const value = from + (target - from) * eased;
      setDisplay(value);
      fromRef.current = value;
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return display;
}

interface StatCardProps {
  label: string;
  value: number;
  hint: string;
  icon: string;
  accent: "emerald" | "rose" | "sky" | "amber";
  delay: number;
  negative?: boolean;
}

const ACCENTS = {
  emerald: {
    glow: "from-emerald-400/30 to-teal-400/0",
    iconBg: "bg-emerald-400/15 text-emerald-300 ring-emerald-300/30",
    bar: "from-emerald-400 to-teal-300",
  },
  rose: {
    glow: "from-rose-400/30 to-orange-400/0",
    iconBg: "bg-rose-400/15 text-rose-300 ring-rose-300/30",
    bar: "from-rose-400 to-orange-300",
  },
  amber: {
    glow: "from-amber-400/30 to-yellow-400/0",
    iconBg: "bg-amber-400/15 text-amber-300 ring-amber-300/30",
    bar: "from-amber-400 to-yellow-300",
  },
  sky: {
    glow: "from-sky-400/30 to-indigo-400/0",
    iconBg: "bg-sky-400/15 text-sky-300 ring-sky-300/30",
    bar: "from-sky-400 to-indigo-300",
  },
} as const;

function StatCard({ label, value, hint, icon, accent, delay, negative }: StatCardProps) {
  const animated = useCountUp(value);
  const a = ACCENTS[accent];

  return (
    <div
      className="ceo-card group relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur-md transition-all duration-500 hover:-translate-y-1 hover:border-white/25 hover:bg-white/[0.09] hover:shadow-2xl hover:shadow-black/30"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        className={`pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br ${a.glow} blur-2xl transition-transform duration-700 group-hover:scale-125`}
      />
      <div className="ceo-shine pointer-events-none absolute inset-0" />

      <div className="relative flex items-start justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">{label}</p>
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-lg ring-1 ${a.iconBg}`}>
          {icon}
        </span>
      </div>

      <p
        className={`relative mt-4 text-2xl font-bold tabular-nums tracking-tight md:text-3xl ${
          negative ? "text-rose-300" : "text-white"
        }`}
      >
        {formatMoney(animated)}
      </p>
      <p className="relative mt-1.5 text-xs text-white/50">{hint}</p>

      <div className="relative mt-5 h-1 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className={`ceo-bar h-full rounded-full bg-gradient-to-r ${a.bar}`}
          style={{ animationDelay: `${delay + 200}ms` }}
        />
      </div>
    </div>
  );
}

export default function CEODashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [income, setIncome] = useState<IncomeEntry[]>([]);
  const [classIncome, setClassIncome] = useState<ClassIncomeEntry[]>([]);
  const [products, setProducts] = useState<ProductSaleEntry[]>([]);
  const [extraExpenses, setExtraExpenses] = useState<ExtraExpenseEntry[]>([]);
  const [headOffice, setHeadOffice] = useState<HeadOfficeExpenseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [range, setRange] = useState<RangeKey>("allTime");
  const [deductionInput, setDeductionInput] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    async function load() {
      try {
        const [inc, cls, prod, extra, ho] = await Promise.all([
          fetchIncomeEntries(),
          fetchClassIncomeEntries(),
          fetchProductSaleEntries().catch(() => [] as ProductSaleEntry[]),
          fetchExtraExpenseEntries(),
          fetchHeadOfficeExpenseEntries(),
        ]);
        if (cancelled) return;
        // Restore the saved deduction value
        const saved = window.localStorage.getItem(DEDUCTION_STORAGE_KEY);
        if (saved) setDeductionInput(saved);
        setIncome(inc);
        setClassIncome(cls);
        setProducts(prod);
        setExtraExpenses(extra);
        setHeadOffice(ho);
      } catch (err) {
        console.error("Error loading CEO dashboard data:", err);
        if (!cancelled) setError("Failed to load income data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  // Main dashboard income (daily income + class income minus returns)
  // plus Derma & Clinic profit (sale - cost), which is only counted here.
  const inRange = useMemo(() => {
    const start = getRangeStart(range);
    const end = toDateStr(new Date());
    return (date: string) => !start || (date >= start && date <= end);
  }, [range]);

  const totalIncome = useMemo(() => {
    const inc = income.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    const cls = classIncome
      .filter((e) => inRange(e.date))
      .reduce((s, e) => s + (e.income - (e.returnedAmount || 0)), 0);
    const prod = products.filter((e) => inRange(e.date)).reduce((s, e) => s + (e.salePrice - e.costPrice), 0);
    return inc + cls + prod;
  }, [income, classIncome, products, inRange]);

  // Same expense definition as the main dashboard: branch extra expenses + head office expenses
  const totalExpenses = useMemo(() => {
    const extra = extraExpenses.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    const ho = headOffice.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    return extra + ho;
  }, [extraExpenses, headOffice, inRange]);

  const operatingProfit = totalIncome - totalExpenses;

  const deduction = Math.max(0, Number(deductionInput) || 0);
  const netProfit = totalIncome - deduction;
  const margin = totalIncome > 0 ? Math.max(-100, Math.min(100, (netProfit / totalIncome) * 100)) : 0;
  const animatedMargin = useCountUp(margin, 1400);

  const handleDeductionChange = (raw: string) => {
    // allow only positive numbers with optional decimals
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return;
    setDeductionInput(raw);
    if (raw === "") window.localStorage.removeItem(DEDUCTION_STORAGE_KEY);
    else window.localStorage.setItem(DEDUCTION_STORAGE_KEY, raw);
  };

  if (!isAdmin) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-3">🔒</div>
          <h1 className="text-xl font-bold text-gray-800 mb-1">Access Denied</h1>
          <p className="text-sm text-gray-500">Only administrators can view the CEO dashboard.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-[#16324F] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 text-sm">Loading CEO dashboard...</p>
        </div>
      </div>
    );
  }

  const ringRadius = 52;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - Math.max(0, animatedMargin) / 100);

  return (
    <>
      <style>{`
        @keyframes ceoRise {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes ceoBar {
          from { width: 0; }
          to   { width: 100%; }
        }
        @keyframes ceoShine {
          0%   { transform: translateX(-120%) skewX(-20deg); }
          60%, 100% { transform: translateX(220%) skewX(-20deg); }
        }
        @keyframes ceoDrift {
          0%, 100% { transform: translate(0, 0); }
          50%      { transform: translate(40px, -30px); }
        }
        .ceo-rise { opacity: 0; animation: ceoRise 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-card { opacity: 0; animation: ceoRise 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-bar  { width: 0; animation: ceoBar 1.4s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-shine::before {
          content: ""; position: absolute; top: 0; bottom: 0; width: 40%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.08), transparent);
          animation: ceoShine 5s ease-in-out infinite;
        }
        .ceo-drift { animation: ceoDrift 14s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .ceo-rise, .ceo-card, .ceo-bar, .ceo-shine::before, .ceo-drift { animation: none; opacity: 1; width: 100%; }
        }
      `}</style>

      <div className="ceo-rise flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#16324F]">CEO Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">Executive summary of income and net profit across all branches</p>
        </div>
        <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
          {RANGES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRange(r.key)}
              className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                range === r.key ? "bg-[#16324F] text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0f2439] via-[#16324F] to-[#1d4a6e] p-5 md:p-8 shadow-xl">
        {/* ambient background */}
        <div className="ceo-drift pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal-400/20 blur-3xl" />
        <div
          className="ceo-drift pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl"
          style={{ animationDelay: "-7s" }}
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)",
            backgroundSize: "32px 32px",
          }}
        />

        <div className="relative grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Income"
            value={totalIncome}
            hint="All branches · income + procedures + derma/clinic profit"
            icon="💰"
            accent="emerald"
            delay={100}
          />
          <StatCard
            label="Operating Net Profit"
            value={operatingProfit}
            hint={`Income − expenses (${formatMoney(totalExpenses)} branch + head office)`}
            icon="🏦"
            accent="amber"
            delay={175}
            negative={operatingProfit < 0}
          />
          <StatCard
            label="Deduction"
            value={deduction}
            hint="Amount subtracted from total income"
            icon="➖"
            accent="rose"
            delay={250}
          />
          <StatCard
            label="Net Profit"
            value={netProfit}
            hint={netProfit >= 0 ? "Income remaining after deduction" : "Deduction exceeds income"}
            icon="📈"
            accent="sky"
            delay={400}
            negative={netProfit < 0}
          />
        </div>

        <div className="relative mt-5 grid gap-5 md:grid-cols-3">
          {/* Deduction input */}
          <div
            className="ceo-card md:col-span-2 rounded-2xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur-md"
            style={{ animationDelay: "550ms" }}
          >
            <label htmlFor="ceo-deduction" className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
              Enter Deduction Amount
            </label>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-white/50">
                  $
                </span>
                <input
                  id="ceo-deduction"
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={deductionInput}
                  onChange={(e) => handleDeductionChange(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-white/10 py-3 pl-9 pr-4 text-lg font-semibold text-white placeholder-white/30 outline-none transition-all focus:border-teal-300/60 focus:bg-white/15 focus:ring-4 focus:ring-teal-300/15"
                />
              </div>
              {deductionInput && (
                <button
                  onClick={() => handleDeductionChange("")}
                  className="rounded-xl border border-white/15 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-white/70 transition-colors hover:bg-white/10 hover:text-white"
                >
                  Reset
                </button>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-white/60">
              <span className="rounded-md bg-emerald-400/10 px-2 py-1 font-medium text-emerald-300">
                {formatMoney(totalIncome)}
              </span>
              <span>−</span>
              <span className="rounded-md bg-rose-400/10 px-2 py-1 font-medium text-rose-300">{formatMoney(deduction)}</span>
              <span>=</span>
              <span
                className={`rounded-md px-2 py-1 font-semibold ${
                  netProfit >= 0 ? "bg-sky-400/10 text-sky-300" : "bg-rose-400/15 text-rose-300"
                }`}
              >
                {formatMoney(netProfit)}
              </span>
            </div>
          </div>

          {/* Profit margin ring */}
          <div
            className="ceo-card flex items-center gap-5 rounded-2xl border border-white/10 bg-white/[0.06] p-6 backdrop-blur-md"
            style={{ animationDelay: "700ms" }}
          >
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
                <defs>
                  <linearGradient id="ceoRing" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#5eead4" />
                    <stop offset="100%" stopColor="#818cf8" />
                  </linearGradient>
                </defs>
                <circle cx="60" cy="60" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
                <circle
                  cx="60"
                  cy="60"
                  r={ringRadius}
                  fill="none"
                  stroke="url(#ceoRing)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className={`text-xl font-bold tabular-nums ${margin < 0 ? "text-rose-300" : "text-white"}`}>
                  {animatedMargin.toFixed(1)}%
                </span>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">Profit Margin</p>
              <p className="mt-1.5 text-xs leading-relaxed text-white/50">
                Share of total income kept as net profit for{" "}
                <span className="font-medium text-white/80">{RANGES.find((r) => r.key === range)?.label.toLowerCase()}</span>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
