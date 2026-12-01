"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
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

// Stored locally so the CEO's deduction survives page reloads
// without touching any shared Firestore collection.
const DEDUCTION_STORAGE_KEY = "branch_dashboard_ceo_deduction";
const DEDUCTION_NOTE_STORAGE_KEY = "branch_dashboard_ceo_deduction_note";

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

function formatRs(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}Rs. ${Math.abs(Math.round(value)).toLocaleString()}`;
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

/* ───────────────────────── Icons ───────────────────────── */

const StethoscopeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
    <path d="M6 3v6a5 5 0 0 0 10 0V3" />
    <path d="M4 3h4M14 3h4" />
    <path d="M11 14v2a5 5 0 0 0 10 0v-1" />
    <circle cx="21" cy="12" r="2" />
  </svg>
);

const PillIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
    <path d="M10.5 20.5 3.5 13.5a4.95 4.95 0 0 1 7-7l7 7a4.95 4.95 0 0 1-7 7Z" />
    <path d="m8.5 8.5 7 7" />
  </svg>
);

const MedKitIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
    <path d="M12 11v5M9.5 13.5h5" />
  </svg>
);

const DeductionIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5" />
    <path d="M14 3v4h4" />
    <path d="M18 7v4" />
    <path d="M8.5 10h5M8.5 14h3" />
    <circle cx="17.5" cy="17.5" r="3.5" />
    <path d="M16 17.5h3" />
  </svg>
);

const ChartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-10 w-10">
    <path d="M4 20h16" />
    <rect x="5" y="13" width="3" height="5" rx="0.5" />
    <rect x="10.5" y="10" width="3" height="8" rx="0.5" />
    <rect x="16" y="7" width="3" height="11" rx="0.5" />
    <path d="m4 10 5-4 4 3 7-6" />
    <path d="M16 3h4v4" />
  </svg>
);

const WalletIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
    <path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2v3" />
    <path d="M3 5v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3" />
    <path d="M21 12h-4a2 2 0 0 0 0 4h4z" />
  </svg>
);

const PrintIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <path d="M6 9V3h12v6" />
    <rect x="3" y="9" width="18" height="8" rx="2" />
    <path d="M6 14h12v7H6z" />
  </svg>
);

/* ───────────────────────── Stat card ───────────────────────── */

type Theme = "teal" | "blue" | "green" | "purple" | "orange";

const THEMES: Record<Theme, { band: string; title: string; iconWrap: string; divider: string; wave: string }> = {
  teal: {
    band: "from-teal-200 via-cyan-100 to-teal-50",
    title: "text-teal-900",
    iconWrap: "bg-teal-100 text-teal-700",
    divider: "bg-teal-300",
    wave: "#14b8a6",
  },
  blue: {
    band: "from-sky-200 via-blue-100 to-sky-50",
    title: "text-[#16324F]",
    iconWrap: "bg-sky-100 text-blue-700",
    divider: "bg-blue-300",
    wave: "#3b82f6",
  },
  green: {
    band: "from-emerald-200 via-green-100 to-emerald-50",
    title: "text-emerald-900",
    iconWrap: "bg-emerald-100 text-emerald-700",
    divider: "bg-emerald-300",
    wave: "#22c55e",
  },
  purple: {
    band: "from-violet-200 via-purple-100 to-fuchsia-50",
    title: "text-violet-950",
    iconWrap: "bg-violet-100 text-violet-700",
    divider: "bg-violet-300",
    wave: "#a855f7",
  },
  orange: {
    band: "from-orange-200 via-amber-100 to-orange-50",
    title: "text-orange-900",
    iconWrap: "bg-orange-100 text-orange-600",
    divider: "bg-orange-300",
    wave: "#f97316",
  },
};

function Wave({ color, className = "" }: { color: string; className?: string }) {
  return (
    <svg viewBox="0 0 400 60" preserveAspectRatio="none" className={`pointer-events-none absolute bottom-0 right-0 h-12 w-3/4 ${className}`}>
      <path d="M0 60 C 140 55, 260 40, 400 0 L 400 60 Z" fill={color} opacity="0.12" />
      <path d="M120 60 C 230 55, 320 38, 400 18 L 400 60 Z" fill={color} opacity="0.85" />
    </svg>
  );
}

interface StatCardProps {
  title: string;
  value: number;
  hint: string;
  icon: ReactNode;
  theme: Theme;
  delay: number;
}

function StatCard({ title, value, hint, icon, theme, delay }: StatCardProps) {
  const animated = useCountUp(value);
  const t = THEMES[theme];

  return (
    <div
      className="ceo-card group relative overflow-hidden rounded-2xl border border-white bg-white shadow-[0_8px_30px_-12px_rgba(22,50,79,0.25)] transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_20px_45px_-15px_rgba(22,50,79,0.35)]"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className={`relative bg-gradient-to-r ${t.band} px-6 pb-6 pt-4 text-center`}>
        <h3 className={`text-lg font-bold tracking-tight md:text-xl ${t.title}`}>{title}</h3>
        <svg viewBox="0 0 400 20" preserveAspectRatio="none" className="absolute -bottom-px left-0 h-5 w-full">
          <path d="M0 20 C 120 0, 260 18, 400 4 L 400 20 Z" fill="white" />
        </svg>
      </div>

      <div className="relative flex items-center gap-5 px-6 pb-8 pt-3">
        <div
          className={`ceo-icon flex h-16 w-16 shrink-0 items-center justify-center rounded-full ${t.iconWrap} transition-transform duration-500 group-hover:scale-110 group-hover:rotate-6`}
        >
          {icon}
        </div>
        <div className={`h-12 w-px ${t.divider}`} />
        <div className="min-w-0 flex-1">
          <p
            className={`truncate text-2xl font-extrabold tabular-nums tracking-tight md:text-3xl ${
              value < 0 ? "text-rose-600" : "text-[#0f1f3d]"
            }`}
          >
            {formatRs(animated)}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-slate-500">{hint}</p>
        </div>
      </div>

      <Wave color={t.wave} className="ceo-wave" />
    </div>
  );
}

/* ───────────────────────── Page ───────────────────────── */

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
  // Date filter ("" = open ended). Presets just fill these in.
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [deductionInput, setDeductionInput] = useState("");
  const [deductionNote, setDeductionNote] = useState("");
  const [receipt, setReceipt] = useState<{ no: string; issuedAt: Date } | null>(null);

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
        // Restore the saved deduction value and note
        const saved = window.localStorage.getItem(DEDUCTION_STORAGE_KEY);
        if (saved) setDeductionInput(saved);
        const savedNote = window.localStorage.getItem(DEDUCTION_NOTE_STORAGE_KEY);
        if (savedNote) setDeductionNote(savedNote);
        setIncome(inc);
        setClassIncome(cls);
        setProducts(prod);
        setExtraExpenses(extra);
        setHeadOffice(ho);
      } catch (err) {
        console.error("Error loading CEO dashboard data:", err);
        if (!cancelled) setError("Failed to load dashboard data.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const inRange = useMemo(
    () => (date: string) => (!startDate || date >= startDate) && (!endDate || date <= endDate),
    [startDate, endDate]
  );

  const applyPreset = (key: RangeKey) => {
    setStartDate(getRangeStart(key) ?? "");
    setEndDate(key === "allTime" ? "" : toDateStr(new Date()));
  };

  const today = toDateStr(new Date());
  const activePreset = RANGES.find(
    (r) => (getRangeStart(r.key) ?? "") === startDate && (r.key === "allTime" ? endDate === "" : endDate === today)
  )?.key;

  const figures = useMemo(() => {
    // Branch income: same as the main dashboard (daily income + class income minus returns)
    const dailyIncome = income.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    const procedureIncome = classIncome
      .filter((e) => inRange(e.date))
      .reduce((s, e) => s + (e.income - (e.returnedAmount || 0)), 0);
    const totalIncome = dailyIncome + procedureIncome;

    // Expenses: same as the main dashboard (branch extra expenses + head office)
    const branchExpenses = extraExpenses.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    const headOfficeExpenses = headOffice.filter((e) => inRange(e.date)).reduce((s, e) => s + e.amount, 0);
    const totalExpenses = branchExpenses + headOfficeExpenses;

    // Derma & Clinic profit is only counted on the CEO dashboard
    const prods = products.filter((e) => inRange(e.date));
    const profitOf = (type: "derma" | "clinic") =>
      prods.filter((e) => e.type === type).reduce((s, e) => s + (e.salePrice - e.costPrice), 0);

    const clinicProfit = profitOf("clinic");
    const dermaProfit = profitOf("derma");

    return {
      branchIncome: totalIncome,
      // CEO total income = branch income + clinic profit + derma profit
      totalIncome: totalIncome + clinicProfit + dermaProfit,
      totalExpenses,
      operatingProfit: totalIncome - totalExpenses,
      clinicProfit,
      dermaProfit,
    };
  }, [income, classIncome, extraExpenses, headOffice, products, inRange]);

  const deduction = Math.max(0, Number(deductionInput) || 0);
  // Deduction is subtracted from total income
  const netProfit = figures.totalIncome - deduction;
  const animatedNet = useCountUp(netProfit, 1400);
  const periodText =
    startDate || endDate
      ? startDate === endDate
        ? startDate
        : `${startDate || "Beginning"} → ${endDate || "Today"}`
      : "All Time";
  const rangeLabel = activePreset ? RANGES.find((r) => r.key === activePreset)!.label : periodText;

  const handleDeductionChange = (raw: string) => {
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return; // positive numbers only
    setDeductionInput(raw);
    if (raw === "") window.localStorage.removeItem(DEDUCTION_STORAGE_KEY);
    else window.localStorage.setItem(DEDUCTION_STORAGE_KEY, raw);
  };

  const handleNoteChange = (note: string) => {
    setDeductionNote(note);
    if (note === "") window.localStorage.removeItem(DEDUCTION_NOTE_STORAGE_KEY);
    else window.localStorage.setItem(DEDUCTION_NOTE_STORAGE_KEY, note);
  };

  const openReceipt = () => {
    const now = new Date();
    const stamp = `${toDateStr(now).replace(/-/g, "")}-${String(now.getHours()).padStart(2, "0")}${String(
      now.getMinutes()
    ).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
    setReceipt({ no: `3DL-${stamp}`, issuedAt: now });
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

  const receiptRows: { label: string; sub: string; value: number; kind?: "minus" | "total" }[] = [
    { label: "Branch Income", sub: "Daily income + procedures (net of returns)", value: figures.branchIncome },
    { label: "Clinic Profit", sub: "Clinic sales − cost", value: figures.clinicProfit },
    { label: "Derma Profit", sub: "Derma sales − cost", value: figures.dermaProfit },
    { label: "Total Income", sub: "Branch income + clinic + derma", value: figures.totalIncome, kind: "total" },
    { label: "Deduction", sub: deductionNote || "CEO deduction", value: deduction, kind: "minus" },
  ];

  return (
    <>
      <style>{`
        @keyframes ceoRise {
          from { opacity: 0; transform: translateY(24px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes ceoWave {
          0%, 100% { transform: translateX(0) scaleY(1); }
          50%      { transform: translateX(-10px) scaleY(1.12); }
        }
        @keyframes ceoFloat {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-4px); }
        }
        @keyframes ceoShine {
          0%   { transform: translateX(-120%) skewX(-20deg); }
          60%, 100% { transform: translateX(260%) skewX(-20deg); }
        }
        @keyframes ceoFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes ceoPop {
          from { opacity: 0; transform: translateY(20px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .ceo-rise { opacity: 0; animation: ceoRise 0.7s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-card { opacity: 0; animation: ceoRise 0.8s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-wave { transform-origin: bottom right; animation: ceoWave 6s ease-in-out infinite; }
        .ceo-icon { animation: ceoFloat 4s ease-in-out infinite; }
        .ceo-shine::before {
          content: ""; position: absolute; top: 0; bottom: 0; width: 35%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.18), transparent);
          animation: ceoShine 5s ease-in-out infinite;
        }
        .ceo-overlay { animation: ceoFade 0.25s ease-out; }
        .ceo-modal   { animation: ceoPop 0.35s cubic-bezier(0.22, 1, 0.36, 1); }
        @media (prefers-reduced-motion: reduce) {
          .ceo-rise, .ceo-card, .ceo-wave, .ceo-icon, .ceo-shine::before, .ceo-overlay, .ceo-modal {
            animation: none; opacity: 1;
          }
        }
        @media print {
          @page { size: A4; margin: 14mm; }
          body * { visibility: hidden !important; }
          .ceo-receipt, .ceo-receipt * { visibility: visible !important; }
          .ceo-receipt {
            position: absolute !important; left: 0; top: 0; width: 100%;
            box-shadow: none !important; border: none !important; max-height: none !important; overflow: visible !important;
          }
          .ceo-no-print { display: none !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}</style>

      {/* Header */}
      <div className="ceo-rise flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#16324F]">CEO Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">3D Life Laser · executive profit summary across all branches</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
            {RANGES.map((r) => (
              <button
                key={r.key}
                onClick={() => applyPreset(r.key)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${
                  activePreset === r.key ? "bg-[#16324F] text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <span className="text-xs font-medium text-slate-500">From:</span>
            <input
              type="date"
              value={startDate}
              max={endDate || undefined}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-32 rounded border border-slate-300 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#16324F]"
            />
            <span className="text-xs font-medium text-slate-500">To:</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-32 rounded border border-slate-300 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#16324F]"
            />
            {(startDate || endDate) && (
              <button
                onClick={() => applyPreset("allTime")}
                className="ml-1 text-xs font-medium text-red-500 hover:text-red-700"
              >
                Clear
              </button>
            )}
          </div>
          <button
            onClick={openReceipt}
            className="flex items-center gap-2 rounded-lg bg-[#16324F] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-[#0f2439] hover:shadow-md"
          >
            <PrintIcon /> Print Receipt
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      <section className="rounded-3xl bg-gradient-to-br from-slate-50 via-blue-50/60 to-indigo-50/60 p-4 md:p-6 border border-slate-200/70">
        {/* Stat cards */}
        <div className="grid gap-5 md:grid-cols-2">
          <div className="md:col-span-2">
            <StatCard
              title="Total Income"
              value={figures.totalIncome}
              hint={`Branch income ${formatRs(figures.branchIncome)} + clinic ${formatRs(figures.clinicProfit)} + derma ${formatRs(figures.dermaProfit)}`}
              icon={<WalletIcon />}
              theme="teal"
              delay={0}
            />
          </div>
          <StatCard
            title="Operating Net Profit"
            value={figures.operatingProfit}
            hint={`Clinical net · ${formatRs(figures.totalIncome)} income − ${formatRs(figures.totalExpenses)} expenses`}
            icon={<StethoscopeIcon />}
            theme="blue"
            delay={80}
          />
          <StatCard
            title="Clinic Profit"
            value={figures.clinicProfit}
            hint="Clinic / medicine sales − cost price"
            icon={<PillIcon />}
            theme="green"
            delay={180}
          />
          <StatCard
            title="Derma Profit"
            value={figures.dermaProfit}
            hint="Derma sales − cost price"
            icon={<MedKitIcon />}
            theme="purple"
            delay={280}
          />
          <StatCard
            title="Deduction"
            value={deduction}
            hint={deductionNote || "Entered below · subtracted from total income"}
            icon={<DeductionIcon />}
            theme="orange"
            delay={380}
          />
        </div>

        {/* Net profit banner */}
        <div
          className="ceo-card ceo-shine relative mt-5 overflow-hidden rounded-2xl bg-gradient-to-r from-[#0f2a52] via-[#16407a] to-[#1d5fb0] shadow-[0_18px_40px_-15px_rgba(15,42,82,0.6)]"
          style={{ animationDelay: "480ms" }}
        >
          <svg viewBox="0 0 800 80" preserveAspectRatio="none" className="ceo-wave pointer-events-none absolute bottom-0 left-0 h-16 w-full">
            <path d="M0 80 C 200 40, 420 75, 800 20 L 800 80 Z" fill="#60a5fa" opacity="0.25" />
            <path d="M0 80 C 260 60, 520 80, 800 45 L 800 80 Z" fill="#93c5fd" opacity="0.2" />
          </svg>
          <div className="relative flex flex-col gap-5 p-6 md:flex-row md:items-center md:p-7">
            <div className="flex items-center gap-5">
              <div className="ceo-icon text-white">
                <ChartIcon />
              </div>
              <div className="h-12 w-px bg-white/30" />
              <div>
                <p className="text-2xl font-bold text-white md:text-3xl">Net Profit</p>
                <p className="text-xs text-blue-100/80">
                  Total Income − Deduction · {rangeLabel}
                </p>
              </div>
            </div>
            <div className="md:ml-auto md:w-[45%]">
              <div className="rounded-2xl bg-white px-6 py-4 text-center shadow-lg">
                <p
                  className={`text-3xl font-extrabold tabular-nums tracking-tight md:text-4xl ${
                    netProfit < 0 ? "text-rose-600" : "text-[#0f1f3d]"
                  }`}
                >
                  {formatRs(animatedNet)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Deduction input */}
        <div
          className="ceo-card mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          style={{ animationDelay: "580ms" }}
        >
          <div className="grid gap-4 md:grid-cols-[1fr_1.4fr_auto] md:items-end">
            <div>
              <label htmlFor="ceo-deduction" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Deduction Amount
              </label>
              <div className="relative mt-1.5">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                  Rs.
                </span>
                <input
                  id="ceo-deduction"
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={deductionInput}
                  onChange={(e) => handleDeductionChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-11 pr-3 text-base font-semibold text-slate-800 outline-none transition-all focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ceo-note" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Note (shown on receipt)
              </label>
              <input
                id="ceo-note"
                type="text"
                maxLength={80}
                placeholder="e.g. CEO withdrawal, partner share…"
                value={deductionNote}
                onChange={(e) => handleNoteChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-all focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
              />
            </div>
            <div className="flex gap-2">
              {(deductionInput || deductionNote) && (
                <button
                  onClick={() => {
                    handleDeductionChange("");
                    handleNoteChange("");
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100"
                >
                  Reset
                </button>
              )}
              <button
                onClick={openReceipt}
                className="flex items-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700"
              >
                <PrintIcon /> Print
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Receipt preview + print */}
      {receipt && (
        <div
          className="ceo-overlay fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm md:items-center"
          onClick={() => setReceipt(null)}
        >
          <div className="ceo-modal w-full max-w-xl" onClick={(e) => e.stopPropagation()}>
            <div className="ceo-receipt overflow-hidden rounded-2xl bg-white shadow-2xl">
              {/* Letterhead */}
              <div className="relative overflow-hidden bg-gradient-to-r from-[#0f2a52] via-[#16407a] to-[#1d5fb0] px-8 py-6 text-white">
                <svg viewBox="0 0 600 60" preserveAspectRatio="none" className="pointer-events-none absolute bottom-0 left-0 h-10 w-full">
                  <path d="M0 60 C 160 20, 360 55, 600 10 L 600 60 Z" fill="#ffffff" opacity="0.12" />
                </svg>
                <div className="relative flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-lg font-black text-[#16407a]">
                      3D
                    </div>
                    <div>
                      <p className="text-xl font-extrabold tracking-wide">3D LIFE LASER</p>
                      <p className="text-[11px] uppercase tracking-[0.2em] text-blue-100">Aesthetic &amp; Laser Clinic</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-blue-100">Profit Receipt</p>
                    <p className="font-mono text-xs font-semibold">{receipt.no}</p>
                  </div>
                </div>
              </div>

              <div className="px-8 py-6">
                {/* Meta */}
                <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs">
                  <div>
                    <p className="text-slate-400">Issued On</p>
                    <p className="font-semibold text-slate-800">
                      {receipt.issuedAt.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })}
                      {" · "}
                      {receipt.issuedAt.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Period</p>
                    <p className="font-semibold text-slate-800">
                      {activePreset ? rangeLabel : "Custom Range"}
                      {startDate || endDate ? ` (${periodText})` : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400">Prepared By</p>
                    <p className="font-semibold text-slate-800">{user?.name ?? "Administrator"}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Scope</p>
                    <p className="font-semibold text-slate-800">All Branches</p>
                  </div>
                </div>

                {/* Lines */}
                <table className="mt-5 w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#16324F] text-left text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="pb-2 font-semibold">Description</th>
                      <th className="pb-2 text-right font-semibold">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receiptRows.map((row) => (
                      <tr
                        key={row.label}
                        className={`border-b border-dashed border-slate-200 ${row.kind === "total" ? "bg-teal-50/70" : ""}`}
                      >
                        <td className="py-2.5 pr-2">
                          <p className="font-semibold text-slate-800">{row.label}</p>
                          <p className="text-[11px] text-slate-400">{row.sub}</p>
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold tabular-nums ${
                            row.kind === "minus" ? "text-rose-600" : row.value < 0 ? "text-rose-600" : "text-slate-800"
                          }`}
                        >
                          {row.kind === "minus" ? `(${formatRs(row.value)})` : formatRs(row.value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Total */}
                <div className="mt-4 flex items-center justify-between rounded-xl bg-gradient-to-r from-[#0f2a52] to-[#1d5fb0] px-5 py-4 text-white">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-blue-100">Net Profit</p>
                    <p className="text-[11px] text-blue-100/80">Total Income − Deduction</p>
                  </div>
                  <p className="text-2xl font-extrabold tabular-nums">{formatRs(netProfit)}</p>
                </div>

                {/* Reference figures */}
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-slate-200 px-3 py-2">
                    <p className="text-slate-400">Total Expenses (ref.)</p>
                    <p className="font-semibold tabular-nums text-slate-700">{formatRs(figures.totalExpenses)}</p>
                  </div>
                  <div className="rounded-lg border border-slate-200 px-3 py-2 text-right">
                    <p className="text-slate-400">Operating Net Profit (ref.)</p>
                    <p className={`font-semibold tabular-nums ${figures.operatingProfit < 0 ? "text-rose-600" : "text-slate-700"}`}>
                      {formatRs(figures.operatingProfit)}
                    </p>
                  </div>
                </div>

                {/* Signatures */}
                <div className="mt-12 grid grid-cols-2 gap-10 text-center text-[11px] text-slate-500">
                  <div>
                    <div className="border-t border-slate-400 pt-1.5">Prepared By</div>
                  </div>
                  <div>
                    <div className="border-t border-slate-400 pt-1.5">Chief Executive Officer</div>
                  </div>
                </div>

                <p className="mt-8 border-t border-slate-100 pt-3 text-center text-[10px] text-slate-400">
                  This is a system-generated receipt from the 3D Life Laser Branch Dashboard. Thank you.
                </p>
              </div>
            </div>

            {/* Actions (not printed) */}
            <div className="ceo-no-print mt-4 flex justify-end gap-2">
              <button
                onClick={() => setReceipt(null)}
                className="rounded-xl bg-white/90 px-4 py-2 text-sm font-semibold text-slate-700 shadow hover:bg-white"
              >
                Close
              </button>
              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2 text-sm font-semibold text-white shadow hover:bg-orange-700"
              >
                <PrintIcon /> Print / Save PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
