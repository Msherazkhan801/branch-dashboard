"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/components/AuthProvider";
import {
  fetchIncomeEntries,
  fetchClassIncomeEntries,
  fetchProductSaleEntries,
  fetchExtraExpenseEntries,
  fetchHeadOfficeExpenseEntries,
  fetchCeoDeductions,
  addCeoDeduction,
  updateCeoDeduction,
  deleteCeoDeduction,
} from "@/lib/firestoreService";
import {
  CeoDeductionEntry,
  CeoDeductionSnapshot,
  ClassIncomeEntry,
  ExtraExpenseEntry,
  HeadOfficeExpenseEntry,
  IncomeEntry,
  ProductSaleEntry,
} from "@/types";

const PAGE_SIZE = 10;

interface ReceiptData {
  no: string;
  title: string;
  issuedAt: Date;
  printedAt: Date;
  preparedBy: string;
  totals: CeoDeductionSnapshot;
  deduction: number;
  deductionNote: string;
  deductionDate?: string;
}

function stampOf(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(
    d.getSeconds()
  )}`;
}

function formatDateTime(d: Date): string {
  return `${d.toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" })} · ${d.toLocaleTimeString(
    undefined,
    { hour: "2-digit", minute: "2-digit" }
  )}`;
}

function formatDay(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}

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

const EditIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <path d="M3 6h18" />
    <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
  </svg>
);

const PrintIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <path d="M6 9V3h12v6" />
    <rect x="3" y="9" width="18" height="8" rx="2" />
    <path d="M6 14h12v7H6z" />
  </svg>
);

const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
    <path d="M8 14h3M8 18h6" />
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
  const [deductions, setDeductions] = useState<CeoDeductionEntry[]>([]);
  // Deduction form (used for both add and edit)
  const [amountInput, setAmountInput] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [dateInput, setDateInput] = useState(() => toDateStr(new Date()));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [showDaily, setShowDaily] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    async function load() {
      try {
        const [inc, cls, prod, extra, ho, deds] = await Promise.all([
          fetchIncomeEntries(),
          fetchClassIncomeEntries(),
          fetchProductSaleEntries().catch(() => [] as ProductSaleEntry[]),
          fetchExtraExpenseEntries(),
          fetchHeadOfficeExpenseEntries(),
          fetchCeoDeductions().catch((err) => {
            console.error("Error loading CEO deductions:", err);
            return [] as CeoDeductionEntry[];
          }),
        ]);
        if (cancelled) return;
        setDeductions(deds);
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
    setPage(1);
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
      // Total income = branch income only (daily income + procedures)
      totalIncome,
      totalExpenses,
      branchExpenses,
      headOfficeExpenses,
      // Operating net profit = total income + derma profit + pharmacy (clinic) profit
      operatingProfit: totalIncome + dermaProfit + clinicProfit,
      clinicProfit,
      dermaProfit,
    };
  }, [income, classIncome, extraExpenses, headOffice, products, inRange]);

  // Saved deductions that fall inside the selected date range
  const deductionsInRange = useMemo(() => deductions.filter((d) => inRange(d.date)), [deductions, inRange]);
  const deduction = deductionsInRange.reduce((s, d) => s + d.amount, 0);

  // Daily report: per day, deduction minus that day's expenses (branch + head office)
  const dailyReport = useMemo(() => {
    const map = new Map<string, { date: string; deduction: number; branchExpenses: number; headOfficeExpenses: number }>();
    const row = (date: string) => {
      let r = map.get(date);
      if (!r) {
        r = { date, deduction: 0, branchExpenses: 0, headOfficeExpenses: 0 };
        map.set(date, r);
      }
      return r;
    };
    deductionsInRange.forEach((d) => (row(d.date).deduction += d.amount));
    extraExpenses.filter((e) => inRange(e.date)).forEach((e) => (row(e.date).branchExpenses += e.amount));
    headOffice.filter((e) => inRange(e.date)).forEach((e) => (row(e.date).headOfficeExpenses += e.amount));

    const rows = [...map.values()]
      .map((r) => {
        const expenses = r.branchExpenses + r.headOfficeExpenses;
        return { ...r, expenses, balance: r.deduction - expenses };
      })
      .sort((a, b) => b.date.localeCompare(a.date)); // newest day first

    const totals = rows.reduce(
      (t, r) => ({
        deduction: t.deduction + r.deduction,
        branchExpenses: t.branchExpenses + r.branchExpenses,
        headOfficeExpenses: t.headOfficeExpenses + r.headOfficeExpenses,
        expenses: t.expenses + r.expenses,
        balance: t.balance + r.balance,
      }),
      { deduction: 0, branchExpenses: 0, headOfficeExpenses: 0, expenses: 0, balance: 0 }
    );
    return { rows, totals };
  }, [deductionsInRange, extraExpenses, headOffice, inRange]);

  // Pagination for the deduction history table
  const pageCount = Math.max(1, Math.ceil(deductionsInRange.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageRows = deductionsInRange.slice(pageStart, pageStart + PAGE_SIZE);
  // Deduction is subtracted from operating net profit
  const netProfit = figures.operatingProfit - deduction;
  const animatedNet = useCountUp(netProfit, 1400);
  const periodText =
    startDate || endDate
      ? startDate === endDate
        ? startDate
        : `${startDate || "Beginning"} → ${endDate || "Today"}`
      : "All Time";
  const rangeLabel = activePreset ? RANGES.find((r) => r.key === activePreset)!.label : periodText;

  const snapshotNow = (): CeoDeductionSnapshot => ({
    periodLabel: activePreset ? `${rangeLabel}${startDate || endDate ? ` (${periodText})` : ""}` : periodText,
    totalIncome: figures.totalIncome,
    totalExpenses: figures.totalExpenses,
    branchExpenses: figures.branchExpenses,
    headOfficeExpenses: figures.headOfficeExpenses,
    dermaProfit: figures.dermaProfit,
    pharmacyProfit: figures.clinicProfit,
    operatingProfit: figures.operatingProfit,
  });

  const receiptForDeduction = (d: CeoDeductionEntry): ReceiptData => {
    const created = d.createdAt ? new Date(d.createdAt) : new Date();
    return {
      no: `3DL-D-${stampOf(created)}`,
      title: "Deduction Receipt",
      issuedAt: created,
      printedAt: new Date(),
      preparedBy: d.createdBy || "Administrator",
      totals: snapshotNow(), // always use the figures for the currently selected date filter
      deduction: d.amount,
      deductionNote: d.note,
      deductionDate: d.date,
    };
  };

  const openSummaryReceipt = () => {
    const now = new Date();
    setReceipt({
      no: `3DL-S-${stampOf(now)}`,
      title: "Profit Summary",
      issuedAt: now,
      printedAt: now,
      preparedBy: user?.name ?? "Administrator",
      totals: snapshotNow(),
      deduction,
      deductionNote: `${deductionsInRange.length} saved deduction${deductionsInRange.length === 1 ? "" : "s"} in this period`,
    });
  };

  const resetForm = () => {
    setAmountInput("");
    setNoteInput("");
    setDateInput(toDateStr(new Date()));
    setEditingId(null);
    setFormError("");
  };

  const handleAmountChange = (raw: string) => {
    if (raw !== "" && !/^\d*\.?\d*$/.test(raw)) return; // positive numbers only
    setAmountInput(raw);
  };

  const handleSaveDeduction = async () => {
    const amount = Number(amountInput);
    if (!amountInput || !amount || amount <= 0) {
      setFormError("Enter a deduction amount greater than 0.");
      return;
    }
    if (!dateInput) {
      setFormError("Select the deduction date.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      if (editingId) {
        const updatedAt = new Date().toISOString();
        const changes = { amount, note: noteInput.trim(), date: dateInput, updatedAt };
        await updateCeoDeduction(editingId, changes);
        setDeductions((prev) => prev.map((d) => (d.id === editingId ? { ...d, ...changes } : d)));
        resetForm();
      } else {
        const saved = await addCeoDeduction({
          amount,
          note: noteInput.trim(),
          date: dateInput,
          createdAt: new Date().toISOString(),
          createdBy: user?.name ?? "Administrator",
          snapshot: snapshotNow(),
        });
        setDeductions((prev) => [saved, ...prev]);
        resetForm();
        setPage(1); // newest entry is shown first
      }
    } catch (err) {
      console.error("Error saving CEO deduction:", err);
      setFormError("Could not save the deduction. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (d: CeoDeductionEntry) => {
    setEditingId(d.id);
    setAmountInput(String(d.amount));
    setNoteInput(d.note);
    setDateInput(d.date);
    setFormError("");
    document.getElementById("ceo-deduction-form")?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const handleDelete = async (d: CeoDeductionEntry) => {
    if (!window.confirm(`Delete deduction of ${formatRs(d.amount)} dated ${formatDay(d.date)}? This cannot be undone.`)) return;
    setDeletingId(d.id);
    try {
      await deleteCeoDeduction(d.id);
      setDeductions((prev) => prev.filter((x) => x.id !== d.id));
      if (editingId === d.id) resetForm();
    } catch (err) {
      console.error("Error deleting CEO deduction:", err);
      setError("Could not delete the deduction. Please try again.");
    } finally {
      setDeletingId(null);
    }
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

  const receiptRows: { label: string; sub: string; value: number; kind?: "minus" | "total" | "info" }[] = receipt
    ? [
        { label: "Total Income", sub: "Daily income + procedures (net of returns)", value: receipt.totals.totalIncome },
        { label: "Derma Profit", sub: "Derma sales − cost", value: receipt.totals.dermaProfit },
        { label: "Pharmacy Profit", sub: "Pharmacy sales − cost", value: receipt.totals.pharmacyProfit },
        {
          label: "Operating Net Profit",
          sub: "Total income + derma + pharmacy",
          value: receipt.totals.operatingProfit,
          kind: "total",
        },
        {
          label: "Deduction",
          sub: receipt.deductionNote || "CEO deduction · from operating net profit",
          value: receipt.deduction,
          kind: "minus",
        },
        {
          label: "Total Expenses",
          sub:
            receipt.totals.branchExpenses !== undefined && receipt.totals.headOfficeExpenses !== undefined
              ? `Branch ${formatRs(receipt.totals.branchExpenses)} + head office ${formatRs(receipt.totals.headOfficeExpenses)}`
              : "Branch expenses + head office",
          // shown for reference only — not part of the profit calculation
          value: receipt.totals.totalExpenses,
          kind: "info",
        },
      ]
    : [];
  const receiptNet = receipt ? receipt.totals.operatingProfit - receipt.deduction : 0;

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
        .ceo-row { opacity: 0; animation: ceoRise 0.5s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
        .ceo-modal   { animation: ceoPop 0.35s cubic-bezier(0.22, 1, 0.36, 1); }
        @media (prefers-reduced-motion: reduce) {
          .ceo-rise, .ceo-card, .ceo-wave, .ceo-icon, .ceo-shine::before, .ceo-overlay, .ceo-modal, .ceo-row {
            animation: none; opacity: 1;
          }
        }
        @media print {
          @page { size: A4; margin: 10mm; }
          /* Print only the receipt: remove the whole app from the page flow */
          html, body { height: auto !important; min-height: 0 !important; background: #fff !important; }
          body > *:not(.ceo-print-root) { display: none !important; }
          .ceo-print-root .ceo-overlay {
            position: static !important; display: block !important; padding: 0 !important;
            background: none !important; backdrop-filter: none !important; overflow: visible !important;
            animation: none !important;
          }
          .ceo-print-root .ceo-modal { max-width: 100% !important; animation: none !important; transform: none !important; }
          .ceo-receipt {
            box-shadow: none !important; border-radius: 0 !important;
            break-inside: avoid; page-break-inside: avoid;
          }
          .ceo-receipt .ceo-sign { margin-top: 2.5rem !important; }
          .ceo-receipt .ceo-foot { margin-top: 1.25rem !important; }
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
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="w-32 rounded border border-slate-300 px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-[#16324F]"
            />
            <span className="text-xs font-medium text-slate-500">To:</span>
            <input
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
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
            onClick={() => setShowDaily(true)}
            className="flex items-center gap-2 rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all hover:bg-orange-700 hover:shadow-md"
          >
            <CalendarIcon /> Daily Report
          </button>
          <button
            onClick={openSummaryReceipt}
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
              title="Operating Net Profit"
              value={figures.operatingProfit}
              hint={`${formatRs(figures.totalIncome)} income + derma ${formatRs(
                figures.dermaProfit
              )} + pharmacy ${formatRs(figures.clinicProfit)}`}
              icon={<StethoscopeIcon />}
              theme="blue"
              delay={0}
            />
          </div>
          <StatCard
            title="Derma Profit"
            value={figures.dermaProfit}
            hint="Derma sales − cost price"
            icon={<MedKitIcon />}
            theme="purple"
            delay={100}
          />
          <StatCard
            title="Pharmacy Profit"
            value={figures.clinicProfit}
            hint="Pharmacy / medicine sales − cost price"
            icon={<PillIcon />}
            theme="green"
            delay={200}
          />
          <StatCard
            title="Total Income"
            value={figures.totalIncome}
            hint="All branches · daily income + procedures"
            icon={<WalletIcon />}
            theme="teal"
            delay={300}
          />
          <StatCard
            title="Deduction"
            value={deduction}
            hint={`${deductionsInRange.length} saved deduction${deductionsInRange.length === 1 ? "" : "s"} · subtracted from operating net profit`}
            icon={<DeductionIcon />}
            theme="orange"
            delay={400}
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
                  Operating Net Profit − Deduction · {rangeLabel}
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

        {/* Deduction form */}
        <div
          id="ceo-deduction-form"
          className={`ceo-card mt-5 rounded-2xl border bg-white p-5 shadow-sm transition-colors ${
            editingId ? "border-orange-300 ring-4 ring-orange-100" : "border-slate-200"
          }`}
          style={{ animationDelay: "580ms" }}
        >
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#16324F]">{editingId ? "Edit Deduction" : "Add Deduction"}</h2>
              <p className="text-xs text-slate-500">
                {editingId
                  ? "Update the amount, date or note, then save."
                  : "Saved deductions are listed below — print a receipt from the table any time."}
              </p>
            </div>
            {editingId && (
              <span className="rounded-full bg-orange-100 px-3 py-1 text-[11px] font-semibold text-orange-700">Editing</span>
            )}
          </div>
          <div className="grid gap-4 md:grid-cols-[1fr_0.9fr_1.4fr_auto] md:items-end">
            <div>
              <label htmlFor="ceo-deduction" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Amount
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
                  value={amountInput}
                  onChange={(e) => handleAmountChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-11 pr-3 text-base font-semibold text-slate-800 outline-none transition-all focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
                />
              </div>
            </div>
            <div>
              <label htmlFor="ceo-date" className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Date
              </label>
              <input
                id="ceo-date"
                type="date"
                value={dateInput}
                onChange={(e) => setDateInput(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-all focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
              />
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
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-sm text-slate-800 outline-none transition-all focus:border-orange-400 focus:bg-white focus:ring-4 focus:ring-orange-100"
              />
            </div>
            <div className="flex gap-2">
              {(editingId || amountInput || noteInput) && (
                <button
                  onClick={resetForm}
                  disabled={saving}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>
              )}
              <button
                onClick={handleSaveDeduction}
                disabled={saving}
                className="flex items-center gap-2 whitespace-nowrap rounded-xl bg-orange-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-700 disabled:cursor-wait disabled:opacity-60"
              >
                {saving && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />}
                {editingId ? "Update Deduction" : "Save Deduction"}
              </button>
            </div>
          </div>
          {formError && <p className="mt-3 text-xs font-medium text-rose-600">{formError}</p>}
        </div>

        {/* Deduction history table */}
        <div
          className="ceo-card mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          style={{ animationDelay: "680ms" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-orange-50 to-white px-5 py-4">
            <div>
              <h2 className="text-base font-bold text-[#16324F]">Deduction History</h2>
              <p className="text-xs text-slate-500">
                Showing {deductionsInRange.length} of {deductions.length} · {rangeLabel}
              </p>
            </div>
            <div className="rounded-xl bg-orange-100 px-4 py-2 text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-700">Total Deducted</p>
              <p className="text-base font-extrabold tabular-nums text-orange-900">{formatRs(deduction)}</p>
            </div>
          </div>

          {deductionsInRange.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-orange-50 text-orange-500">
                <DeductionIcon />
              </div>
              <p className="text-sm font-medium text-slate-600">No deductions in this period</p>
              <p className="text-xs text-slate-400">Add one above and it will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-3 font-semibold">#</th>
                    <th className="px-5 py-3 font-semibold">Deduction Date</th>
                    <th className="px-5 py-3 font-semibold">Note</th>
                    <th className="px-5 py-3 text-right font-semibold">Amount</th>
                    <th className="px-5 py-3 font-semibold">Created</th>
                    <th className="px-5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((d, i) => (
                    <tr
                      key={`${currentPage}-${d.id}`}
                      className={`ceo-row border-t border-slate-100 transition-colors hover:bg-orange-50/40 ${
                        editingId === d.id ? "bg-orange-50" : ""
                      } ${deletingId === d.id ? "opacity-40" : ""}`}
                      style={{ animationDelay: `${Math.min(i, 12) * 50}ms` }}
                    >
                      <td className="px-5 py-3 text-xs text-slate-400">{pageStart + i + 1}</td>
                      <td className="whitespace-nowrap px-5 py-3 font-medium text-slate-800">{formatDay(d.date)}</td>
                      <td className="max-w-[260px] truncate px-5 py-3 text-slate-600" title={d.note}>
                        {d.note || <span className="text-slate-300">—</span>}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-bold tabular-nums text-rose-600">
                        {formatRs(d.amount)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                        {d.createdAt ? formatDateTime(new Date(d.createdAt)) : "—"}
                        {d.createdBy && <span className="block text-[10px] text-slate-400">by {d.createdBy}</span>}
                        {d.updatedAt && (
                          <span className="block text-[10px] text-amber-600">edited {formatDateTime(new Date(d.updatedAt))}</span>
                        )}
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => setReceipt(receiptForDeduction(d))}
                            title="Print receipt"
                            className="rounded-lg p-2 text-[#16324F] transition-colors hover:bg-blue-50"
                          >
                            <PrintIcon />
                          </button>
                          <button
                            onClick={() => handleEdit(d)}
                            title="Edit"
                            className="rounded-lg p-2 text-amber-600 transition-colors hover:bg-amber-50"
                          >
                            <EditIcon />
                          </button>
                          <button
                            onClick={() => handleDelete(d)}
                            disabled={deletingId === d.id}
                            title="Delete"
                            className="rounded-lg p-2 text-rose-600 transition-colors hover:bg-rose-50 disabled:opacity-50"
                          >
                            <TrashIcon />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {deductionsInRange.length > PAGE_SIZE && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-3">
                  <p className="text-xs text-slate-500">
                    Showing <span className="font-semibold text-slate-700">{pageStart + 1}</span>–
                    <span className="font-semibold text-slate-700">
                      {Math.min(pageStart + PAGE_SIZE, deductionsInRange.length)}
                    </span>{" "}
                    of <span className="font-semibold text-slate-700">{deductionsInRange.length}</span>
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setPage(currentPage - 1)}
                      disabled={currentPage === 1}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ‹ Prev
                    </button>
                    {Array.from({ length: pageCount }, (_, i) => i + 1)
                      .filter((n) => n === 1 || n === pageCount || Math.abs(n - currentPage) <= 1)
                      .map((n, idx, arr) => (
                        <span key={n} className="flex items-center">
                          {idx > 0 && n - arr[idx - 1] > 1 && <span className="px-1 text-xs text-slate-400">…</span>}
                          <button
                            onClick={() => setPage(n)}
                            className={`h-8 min-w-8 rounded-lg px-2 text-xs font-semibold transition-all ${
                              n === currentPage
                                ? "bg-[#16324F] text-white shadow-sm"
                                : "text-slate-600 hover:bg-slate-100"
                            }`}
                          >
                            {n}
                          </button>
                        </span>
                      ))}
                    <button
                      onClick={() => setPage(currentPage + 1)}
                      disabled={currentPage === pageCount}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next ›
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Daily report: deduction − expenses per day */}
      {showDaily &&
        !receipt &&
        createPortal(
          <div className="ceo-print-root">
            <div
              className="ceo-overlay fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm md:items-center"
              onClick={() => setShowDaily(false)}
            >
              <div className="ceo-modal w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
                <div className="ceo-receipt overflow-hidden rounded-2xl bg-white shadow-2xl">
                  <div className="relative overflow-hidden bg-gradient-to-r from-[#0f2a52] via-[#16407a] to-[#1d5fb0] px-6 py-5 text-white">
                    <div className="relative flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-lg font-extrabold tracking-wide">Daily Report</p>
                        <p className="text-[11px] text-blue-100">Deduction − Expenses (branch + head office) · {rangeLabel}</p>
                      </div>
                      <div className="rounded-xl bg-white/15 px-4 py-2 text-right">
                        <p className="text-[10px] uppercase tracking-[0.18em] text-blue-100">Balance</p>
                        <p
                          className={`text-xl font-extrabold tabular-nums ${
                            dailyReport.totals.balance < 0 ? "text-rose-200" : "text-white"
                          }`}
                        >
                          {formatRs(dailyReport.totals.balance)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {dailyReport.rows.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-600">No deductions or expenses in this period</p>
                      <p className="text-xs text-slate-400">Change the date filter to see other days.</p>
                    </div>
                  ) : (
                    <div className="max-h-[60vh] overflow-auto print:max-h-none print:overflow-visible">
                      <table className="w-full text-sm">
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500">
                            <th className="px-4 py-3 font-semibold">Date</th>
                            <th className="px-4 py-3 text-right font-semibold">Deduction</th>
                            <th className="px-4 py-3 text-right font-semibold">Branch Exp.</th>
                            <th className="px-4 py-3 text-right font-semibold">Head Office Exp.</th>
                            <th className="px-4 py-3 text-right font-semibold">Total Expenses</th>
                            <th className="px-4 py-3 text-right font-semibold">Deduction − Expenses</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dailyReport.rows.map((r) => (
                            <tr key={r.date} className="border-t border-slate-100 hover:bg-orange-50/40">
                              <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-800">{formatDay(r.date)}</td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-orange-700">
                                {formatRs(r.deduction)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                                {formatRs(r.branchExpenses)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-slate-600">
                                {formatRs(r.headOfficeExpenses)}
                              </td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold tabular-nums text-slate-800">
                                {formatRs(r.expenses)}
                              </td>
                              <td
                                className={`whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums ${
                                  r.balance < 0 ? "text-rose-600" : "text-emerald-700"
                                }`}
                              >
                                {formatRs(r.balance)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="sticky bottom-0">
                          <tr className="border-t-2 border-[#16324F] bg-slate-100 font-bold text-slate-800">
                            <td className="px-4 py-3">Total ({dailyReport.rows.length} days)</td>
                            <td className="px-4 py-3 text-right tabular-nums text-orange-700">
                              {formatRs(dailyReport.totals.deduction)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatRs(dailyReport.totals.branchExpenses)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {formatRs(dailyReport.totals.headOfficeExpenses)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatRs(dailyReport.totals.expenses)}</td>
                            <td
                              className={`px-4 py-3 text-right tabular-nums ${
                                dailyReport.totals.balance < 0 ? "text-rose-600" : "text-emerald-700"
                              }`}
                            >
                              {formatRs(dailyReport.totals.balance)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>

                <div className="ceo-no-print mt-4 flex justify-end gap-2">
                  <button
                    onClick={() => setShowDaily(false)}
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
          </div>,
          document.body
        )}

      {/* Receipt preview + print */}
      {receipt &&
        createPortal(
        <div className="ceo-print-root">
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
                    <p className="text-[10px] uppercase tracking-[0.2em] text-blue-100">{receipt.title}</p>
                    <p className="font-mono text-xs font-semibold">{receipt.no}</p>
                  </div>
                </div>
              </div>

              <div className="px-8 py-6">
                {/* Meta */}
                <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 px-4 py-3 text-xs">
                  <div>
                    <p className="text-slate-400">{receipt.deductionDate ? "Created On" : "Issued On"}</p>
                    <p className="font-semibold text-slate-800">{formatDateTime(receipt.issuedAt)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Period</p>
                    <p className="font-semibold text-slate-800">{receipt.totals.periodLabel}</p>
                  </div>
                  <div>
                    <p className="text-slate-400">Prepared By</p>
                    <p className="font-semibold text-slate-800">{receipt.preparedBy}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">{receipt.deductionDate ? "Deduction Date" : "Scope"}</p>
                    <p className="font-semibold text-slate-800">
                      {receipt.deductionDate ? formatDay(receipt.deductionDate) : "All Branches"}
                    </p>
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
                        className={`border-b border-dashed border-slate-200 ${
                          row.kind === "total" ? "bg-teal-50/70" : row.kind === "info" ? "bg-slate-50 text-slate-500" : ""
                        }`}
                      >
                        <td className="py-2.5 pr-2">
                          <p className={`font-semibold ${row.kind === "info" ? "text-slate-500" : "text-slate-800"}`}>
                            {row.label}
                            {row.kind === "info" && (
                              <span className="ml-1.5 text-[10px] font-normal uppercase tracking-wider text-slate-400">
                                for reference
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400">{row.sub}</p>
                        </td>
                        <td
                          className={`py-2.5 text-right font-semibold tabular-nums ${
                            row.kind === "info"
                              ? "text-slate-500"
                              : row.kind === "minus" || row.value < 0
                                ? "text-rose-600"
                                : "text-slate-800"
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
                    <p className="text-[11px] text-blue-100/80">Operating Net Profit − Deduction</p>
                  </div>
                  <p className="text-2xl font-extrabold tabular-nums">{formatRs(receiptNet)}</p>
                </div>

                {/* Signatures */}
                <div className="ceo-sign mt-12 grid grid-cols-2 gap-10 text-center text-[11px] text-slate-500">
                  <div>
                    <div className="border-t border-slate-400 pt-1.5">Prepared By</div>
                  </div>
                  <div>
                    <div className="border-t border-slate-400 pt-1.5">Chief Executive Officer</div>
                  </div>
                </div>

                <p className="ceo-foot mt-8 border-t border-slate-100 pt-3 text-center text-[10px] text-slate-400">
                  System-generated by the 3D Life Laser Branch Dashboard · Printed {formatDateTime(receipt.printedAt)}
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
        </div>,
          document.body
        )}
    </>
  );
}
