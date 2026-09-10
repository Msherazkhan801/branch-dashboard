"use client";

import { useMemo, useState } from "react";
import { ExtraExpenseEntry, HeadOfficeExpenseEntry } from "@/types";
import { exportToXLSX } from "@/lib/exportUtils";

interface CategoryExpenseBreakdownTableProps {
  extraEntries: ExtraExpenseEntry[];
  headOfficeEntries?: HeadOfficeExpenseEntry[];
  showHeadOfficeShare?: boolean;
  branchShareFraction?: number; // e.g. 1 / 4 for 4 branches
  startDate?: string;
  endDate?: string;
  dateRangeLabel?: string;
}

type SortField = "totalAmount" | "count" | "category" | "avgAmount";
type SortOrder = "asc" | "desc";

// Category tag color helper
function getCategoryBadge(category: string) {
  const cat = category.toLowerCase();
  if (cat.includes("food") || cat.includes("lunch") || cat.includes("meal")) {
    return { icon: "🍱", bg: "bg-amber-100 text-amber-800 border-amber-200" };
  }
  if (cat.includes("petrol") || cat.includes("fuel") || cat.includes("transport")) {
    return { icon: "⛽", bg: "bg-blue-100 text-blue-800 border-blue-200" };
  }
  if (cat.includes("rent")) {
    return { icon: "🏠", bg: "bg-purple-100 text-purple-800 border-purple-200" };
  }
  if (cat.includes("salary") || cat.includes("wage") || cat.includes("payroll")) {
    return { icon: "👥", bg: "bg-indigo-100 text-indigo-800 border-indigo-200" };
  }
  if (cat.includes("util") || cat.includes("bill") || cat.includes("electric") || cat.includes("water")) {
    return { icon: "⚡", bg: "bg-yellow-100 text-yellow-800 border-yellow-200" };
  }
  if (cat.includes("head office")) {
    return { icon: "🏛️", bg: "bg-orange-100 text-orange-800 border-orange-200" };
  }
  if (cat.includes("market") || cat.includes("ad")) {
    return { icon: "📢", bg: "bg-pink-100 text-pink-800 border-pink-200" };
  }
  if (cat.includes("maint") || cat.includes("repair")) {
    return { icon: "🔧", bg: "bg-teal-100 text-teal-800 border-teal-200" };
  }
  return { icon: "📦", bg: "bg-gray-100 text-gray-800 border-gray-200" };
}

export default function CategoryExpenseBreakdownTable({
  extraEntries,
  headOfficeEntries = [],
  showHeadOfficeShare = false,
  branchShareFraction = 1,
  startDate,
  endDate,
  dateRangeLabel,
}: CategoryExpenseBreakdownTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("totalAmount");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Aggregate stats per category
  const { rows, totalExpense, totalCount } = useMemo(() => {
    const map = new Map<
      string,
      {
        category: string;
        count: number;
        totalAmount: number;
        branches: Set<string>;
      }
    >();

    // 1. Process extra expenses
    for (const entry of extraEntries) {
      const cat = entry.category || "Other Expenses";
      if (!map.has(cat)) {
        map.set(cat, {
          category: cat,
          count: 0,
          totalAmount: 0,
          branches: new Set(),
        });
      }
      const item = map.get(cat)!;
      item.count += 1;
      item.totalAmount += Number(entry.amount) || 0;
      if (entry.branch) item.branches.add(entry.branch);
    }

    // 2. Process head office expenses (if overall dashboard, include all; if branch, include shared fraction if enabled)
    if (showHeadOfficeShare && headOfficeEntries.length > 0) {
      for (const entry of headOfficeEntries) {
        const cat = `Head Office: ${entry.category || "General"}`;
        const amount = (Number(entry.amount) || 0) * branchShareFraction;
        if (!map.has(cat)) {
          map.set(cat, {
            category: cat,
            count: 0,
            totalAmount: 0,
            branches: new Set(["Head Office"]),
          });
        }
        const item = map.get(cat)!;
        item.count += 1;
        item.totalAmount += amount;
      }
    }

    const allRows = Array.from(map.values()).map((r) => ({
      ...r,
      avgAmount: r.count > 0 ? Math.round(r.totalAmount / r.count) : 0,
    }));

    const sumExpense = allRows.reduce((acc, r) => acc + r.totalAmount, 0);
    const sumCount = allRows.reduce((acc, r) => acc + r.count, 0);

    return {
      rows: allRows,
      totalExpense: sumExpense,
      totalCount: sumCount,
    };
  }, [extraEntries, headOfficeEntries, showHeadOfficeShare, branchShareFraction]);

  // Filter and sort
  const filteredAndSortedRows = useMemo(() => {
    return rows
      .filter((r) => r.category.toLowerCase().includes(searchTerm.toLowerCase().trim()))
      .sort((a, b) => {
        let valA: number | string = 0;
        let valB: number | string = 0;

        switch (sortField) {
          case "totalAmount":
            valA = a.totalAmount;
            valB = b.totalAmount;
            break;
          case "count":
            valA = a.count;
            valB = b.count;
            break;
          case "avgAmount":
            valA = a.avgAmount;
            valB = b.avgAmount;
            break;
          case "category":
            valA = a.category.toLowerCase();
            valB = b.category.toLowerCase();
            break;
        }

        if (typeof valA === "string" && typeof valB === "string") {
          return sortOrder === "asc" ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        return sortOrder === "asc" ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
      });
  }, [rows, searchTerm, sortField, sortOrder]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const handleExport = () => {
    const exportData = filteredAndSortedRows.map((r) => {
      const share = totalExpense > 0 ? ((r.totalAmount / totalExpense) * 100).toFixed(1) : "0";
      return {
        "Expense Category": r.category,
        "Entries / Transactions": r.count,
        "Total Expense ($)": r.totalAmount,
        "Expense Share (%)": `${share}%`,
        "Avg / Entry ($)": r.avgAmount,
      };
    });

    const dateSlug = startDate && endDate ? `${startDate}_to_${endDate}` : startDate ? `from_${startDate}` : endDate ? `to_${endDate}` : "all_time";
    exportToXLSX(exportData, `category-expense-${dateSlug}`);
  };

  const displayDateBadge = dateRangeLabel || (
    startDate && endDate
      ? `${startDate} to ${endDate}`
      : startDate
      ? `From ${startDate}`
      : endDate
      ? `Up to ${endDate}`
      : "All Historical Data"
  );

  if (rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="text-red-500 text-lg">💳</span>
            <h2 className="font-semibold text-gray-800">Expense Breakdown by Category</h2>
          </div>
          <span className="text-[11px] bg-red-50 text-red-700 px-2 py-0.5 rounded-md border border-red-200 font-medium">
            📅 {displayDateBadge}
          </span>
        </div>
        <p className="text-sm text-gray-400">No expense entries found for the selected date range.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col h-full">
      {/* Header & Controls */}
      <div className="p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-red-50/60 to-transparent">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-red-100 text-red-700 flex items-center justify-center font-bold text-base shadow-xs">
            📊
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-800 text-base">Expense Breakdown by Category</h2>
              <span className="text-[11px] bg-red-100/80 text-red-800 px-2 py-0.5 rounded-full font-medium border border-red-200/60">
                📅 {displayDateBadge}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Categorized expense volume (Food, Petrol, Rent, etc.) & budget distribution
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <input
              type="text"
              placeholder="Search category..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-white"
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>

          <button
            onClick={handleExport}
            className="px-3 py-1.5 text-xs font-semibold bg-red-700 hover:bg-red-800 text-white rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span>📥</span> Export XLSX
          </button>
        </div>
      </div>

      {/* Mini KPI Bar */}
      <div className="grid grid-cols-3 bg-red-50/40 border-b border-red-100/80 px-4 py-2 text-xs">
        <div>
          <span className="text-gray-500">Total Spent: </span>
          <span className="font-bold text-red-700">${totalExpense.toLocaleString()}</span>
        </div>
        <div className="text-center">
          <span className="text-gray-500">Transactions: </span>
          <span className="font-bold text-slate-800">{totalCount.toLocaleString()}</span>
        </div>
        <div className="text-right">
          <span className="text-gray-500">Avg / Receipt: </span>
          <span className="font-bold text-gray-700 font-mono">
            ${totalCount > 0 ? Math.round(totalExpense / totalCount).toLocaleString() : 0}
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[440px] overflow-y-auto flex-1">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 z-10">
            <tr className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-b border-gray-200">
              <th
                onClick={() => handleSort("category")}
                className="p-3 cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center gap-1">
                  <span>Expense Category</span>
                  {sortField === "category" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("count")}
                className="p-3 text-right cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Entries</span>
                  {sortField === "count" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("totalAmount")}
                className="p-3 text-right cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Total Spent</span>
                  {sortField === "totalAmount" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("avgAmount")}
                className="p-3 text-right hidden sm:table-cell cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Avg / Entry</span>
                  {sortField === "avgAmount" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th className="p-3 text-left w-32 hidden md:table-cell">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredAndSortedRows.map((row) => {
              const badge = getCategoryBadge(row.category);
              const share = totalExpense > 0 ? (row.totalAmount / totalExpense) * 100 : 0;

              return (
                <tr key={row.category} className="hover:bg-red-50/30 transition-colors">
                  <td className="p-3 font-medium text-gray-900 flex items-center gap-2">
                    <span className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-md border font-medium ${badge.bg}`}>
                      <span>{badge.icon}</span>
                      <span className="truncate max-w-[170px] sm:max-w-none">{row.category}</span>
                    </span>
                  </td>
                  <td className="p-3 text-right text-gray-700 font-medium">
                    <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded-full text-xs font-semibold">
                      {row.count}
                    </span>
                  </td>
                  <td className="p-3 text-right font-bold text-red-600">
                    ${row.totalAmount.toLocaleString()}
                  </td>
                  <td className="p-3 text-right text-gray-600 hidden sm:table-cell font-mono text-xs">
                    ${row.avgAmount.toLocaleString()}
                  </td>
                  <td className="p-3 hidden md:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-red-500 h-1.5 rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, share))}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-gray-500 w-9 text-right font-mono">
                        {share.toFixed(1)}%
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>

          {/* Totals Footer */}
          <tfoot className="sticky bottom-0 bg-gray-100 border-t-2 border-gray-300 font-semibold text-gray-900 z-10">
            <tr>
              <td className="p-3">
                <span className="font-bold text-gray-900">Total All Expenses</span>
                <span className="text-xs text-gray-500 ml-1">({filteredAndSortedRows.length})</span>
              </td>
              <td className="p-3 text-right font-bold text-gray-900">
                <span className="bg-slate-200 text-slate-900 px-2.5 py-0.5 rounded-full text-xs font-bold">
                  {totalCount}
                </span>
              </td>
              <td className="p-3 text-right font-extrabold text-red-700 text-base">
                ${totalExpense.toLocaleString()}
              </td>
              <td className="p-3 text-right text-gray-700 hidden sm:table-cell font-mono text-xs font-bold">
                ${totalCount > 0 ? Math.round(totalExpense / totalCount).toLocaleString() : 0}
              </td>
              <td className="p-3 hidden md:table-cell font-mono text-xs text-gray-600">
                100.0%
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
