"use client";

import { useMemo, useState } from "react";
import { ClassIncomeEntry, IncomeEntry } from "@/types";
import { exportToXLSX } from "@/lib/exportUtils";

interface ProcedureIncomeBreakdownTableProps {
  classEntries: ClassIncomeEntry[];
  generalIncomeEntries?: IncomeEntry[];
  startDate?: string;
  endDate?: string;
  dateRangeLabel?: string;
}

type SortField = "netIncome" | "procedures" | "customers" | "procClass" | "avgSpend";
type SortOrder = "asc" | "desc";

export default function ProcedureIncomeBreakdownTable({
  classEntries,
  generalIncomeEntries = [],
  startDate,
  endDate,
  dateRangeLabel,
}: ProcedureIncomeBreakdownTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [sortField, setSortField] = useState<SortField>("netIncome");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  // Aggregate stats per procedure class
  const { rows, totalProcedures, totalCustomers, totalGrossIncome, totalRefunds, totalNetIncome } =
    useMemo(() => {
      const map = new Map<
        string,
        {
          procClass: string;
          procedures: number;
          customers: number;
          returnedCustomers: number;
          grossIncome: number;
          returnedAmount: number;
          netIncome: number;
          branchCounts: Record<string, number>;
        }
      >();

      // Aggregate from ClassIncomeEntry
      for (const entry of classEntries) {
        const cls = entry.procClass || "Other";
        if (!map.has(cls)) {
          map.set(cls, {
            procClass: cls,
            procedures: 0,
            customers: 0,
            returnedCustomers: 0,
            grossIncome: 0,
            returnedAmount: 0,
            netIncome: 0,
            branchCounts: {},
          });
        }
        const item = map.get(cls)!;
        item.procedures += Number(entry.procedures) || 0;
        item.customers += Number(entry.customers) || 0;
        item.returnedCustomers += Number(entry.returnedCustomers) || 0;
        item.grossIncome += Number(entry.income) || 0;
        item.returnedAmount += Number(entry.returnedAmount) || 0;
        item.netIncome += (Number(entry.income) || 0) - (Number(entry.returnedAmount) || 0);

        if (entry.branch) {
          item.branchCounts[entry.branch] = (item.branchCounts[entry.branch] || 0) + (Number(entry.procedures) || 0);
        }
      }

      // If general non-class income entries exist, add a row for them
      const generalTotal = generalIncomeEntries.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
      if (generalTotal > 0) {
        map.set("General / Direct Income", {
          procClass: "General / Direct Income",
          procedures: generalIncomeEntries.length,
          customers: generalIncomeEntries.length,
          returnedCustomers: 0,
          grossIncome: generalTotal,
          returnedAmount: 0,
          netIncome: generalTotal,
          branchCounts: {},
        });
      }

      // Convert to array
      const allRows = Array.from(map.values());

      const tProcedures = allRows.reduce((acc, r) => acc + r.procedures, 0);
      const tCustomers = allRows.reduce((acc, r) => acc + Math.max(0, r.customers - r.returnedCustomers), 0);
      const tGross = allRows.reduce((acc, r) => acc + r.grossIncome, 0);
      const tRefunds = allRows.reduce((acc, r) => acc + r.returnedAmount, 0);
      const tNet = allRows.reduce((acc, r) => acc + r.netIncome, 0);

      return {
        rows: allRows,
        totalProcedures: tProcedures,
        totalCustomers: tCustomers,
        totalGrossIncome: tGross,
        totalRefunds: tRefunds,
        totalNetIncome: tNet,
      };
    }, [classEntries, generalIncomeEntries]);

  // Filter and sort
  const filteredAndSortedRows = useMemo(() => {
    return rows
      .filter((r) => r.procClass.toLowerCase().includes(searchTerm.toLowerCase().trim()))
      .sort((a, b) => {
        let valA: number | string = 0;
        let valB: number | string = 0;

        const activeCustA = Math.max(0, a.customers - a.returnedCustomers);
        const activeCustB = Math.max(0, b.customers - b.returnedCustomers);

        switch (sortField) {
          case "netIncome":
            valA = a.netIncome;
            valB = b.netIncome;
            break;
          case "procedures":
            valA = a.procedures;
            valB = b.procedures;
            break;
          case "customers":
            valA = activeCustA;
            valB = activeCustB;
            break;
          case "avgSpend":
            valA = activeCustA > 0 ? a.netIncome / activeCustA : 0;
            valB = activeCustB > 0 ? b.netIncome / activeCustB : 0;
            break;
          case "procClass":
            valA = a.procClass.toLowerCase();
            valB = b.procClass.toLowerCase();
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
      const activeCust = Math.max(0, r.customers - r.returnedCustomers);
      const share = totalNetIncome > 0 ? ((r.netIncome / totalNetIncome) * 100).toFixed(1) : "0";
      const avg = activeCust > 0 ? Math.round(r.netIncome / activeCust) : 0;
      return {
        "Procedure / Class": r.procClass,
        "Total Customers": r.customers,
        "Returned Customers": r.returnedCustomers,
        "Active Customers": activeCust,
        "Procedures Count": r.procedures,
        "Gross Income ($)": r.grossIncome,
        "Refunded Amount ($)": r.returnedAmount,
        "Net Income ($)": r.netIncome,
        "Income Share (%)": `${share}%`,
        "Avg Spend / Customer ($)": avg,
      };
    });

    const dateSlug = startDate && endDate ? `${startDate}_to_${endDate}` : startDate ? `from_${startDate}` : endDate ? `to_${endDate}` : "all_time";
    exportToXLSX(exportData, `procedure-income-${dateSlug}`);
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
            <span className="text-emerald-600 text-lg">✨</span>
            <h2 className="font-semibold text-gray-800">Income Breakdown by Procedure</h2>
          </div>
          <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-md border border-emerald-200 font-medium">
            📅 {displayDateBadge}
          </span>
        </div>
        <p className="text-sm text-gray-400">No procedure income entries found for the selected date range.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm flex flex-col h-full">
      {/* Header & Controls */}
      <div className="p-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/60 to-transparent">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-base shadow-xs">
            💰
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-gray-800 text-base">Income Breakdown by Procedure</h2>
              <span className="text-[11px] bg-emerald-100/80 text-emerald-800 px-2 py-0.5 rounded-full font-medium border border-emerald-200/60">
                📅 {displayDateBadge}
              </span>
            </div>
            <p className="text-xs text-gray-500">
              Exact customer volume, procedure count & net income per treatment
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <input
              type="text"
              placeholder="Search procedure..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 w-48 sm:w-56 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white"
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
            className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
          >
            <span>📥</span> Export XLSX
          </button>
        </div>
      </div>

      {/* Mini KPI Bar */}
      <div className="grid grid-cols-3 bg-emerald-50/40 border-b border-emerald-100/80 px-4 py-2 text-xs">
        <div>
          <span className="text-gray-500">Net Revenue: </span>
          <span className="font-bold text-emerald-700">${totalNetIncome.toLocaleString()}</span>
        </div>
        <div className="text-center">
          <span className="text-gray-500">Total Customers: </span>
          <span className="font-bold text-purple-700">{totalCustomers.toLocaleString()}</span>
        </div>
        <div className="text-right">
          <span className="text-gray-500">Total Procedures: </span>
          <span className="font-bold text-blue-700">{totalProcedures.toLocaleString()}</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[440px] overflow-y-auto flex-1">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 z-10">
            <tr className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider border-b border-gray-200">
              <th
                onClick={() => handleSort("procClass")}
                className="p-3 cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center gap-1">
                  <span>Procedure / Class</span>
                  {sortField === "procClass" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("customers")}
                className="p-3 text-right cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Customers</span>
                  {sortField === "customers" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("procedures")}
                className="p-3 text-right cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Procedures</span>
                  {sortField === "procedures" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th className="p-3 text-right hidden sm:table-cell">Gross</th>
              <th className="p-3 text-right hidden md:table-cell">Refunds</th>
              <th
                onClick={() => handleSort("netIncome")}
                className="p-3 text-right cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Net Income</span>
                  {sortField === "netIncome" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th
                onClick={() => handleSort("avgSpend")}
                className="p-3 text-right hidden lg:table-cell cursor-pointer hover:bg-gray-100 transition-colors select-none"
              >
                <div className="flex items-center justify-end gap-1">
                  <span>Avg/Cust</span>
                  {sortField === "avgSpend" && (sortOrder === "asc" ? "↑" : "↓")}
                </div>
              </th>
              <th className="p-3 text-left w-32 hidden md:table-cell">Share</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filteredAndSortedRows.map((row) => {
              const activeCust = Math.max(0, row.customers - row.returnedCustomers);
              const hasRefunds = row.returnedAmount > 0;
              const share = totalNetIncome > 0 ? (row.netIncome / totalNetIncome) * 100 : 0;
              const avgSpend = activeCust > 0 ? Math.round(row.netIncome / activeCust) : 0;
              const isHairLaser = row.procClass.toLowerCase().includes("hair removal");

              return (
                <tr
                  key={row.procClass}
                  className={`hover:bg-emerald-50/40 transition-colors ${
                    isHairLaser ? "bg-emerald-50/20" : ""
                  }`}
                >
                  <td className="p-3 font-medium text-gray-900 flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        isHairLaser
                          ? "bg-emerald-500 ring-2 ring-emerald-200"
                          : "bg-blue-400"
                      }`}
                    />
                    <span className="truncate max-w-[170px] sm:max-w-none">{row.procClass}</span>
                    {isHairLaser && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold shrink-0">
                        Popular
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-right font-semibold text-gray-800">
                    {hasRefunds ? (
                      <div>
                        <span>{activeCust}</span>
                        <span className="text-[10px] text-red-500 font-normal ml-1">
                          ({row.returnedCustomers} ret)
                        </span>
                      </div>
                    ) : (
                      <span>{row.customers}</span>
                    )}
                  </td>
                  <td className="p-3 text-right text-gray-700 font-medium">
                    <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded-full text-xs font-semibold">
                      {row.procedures}
                    </span>
                  </td>
                  <td className="p-3 text-right text-gray-600 hidden sm:table-cell">
                    ${row.grossIncome.toLocaleString()}
                  </td>
                  <td className="p-3 text-right text-red-600 hidden md:table-cell text-xs">
                    {hasRefunds ? `-$${row.returnedAmount.toLocaleString()}` : "-"}
                  </td>
                  <td className="p-3 text-right font-bold text-emerald-700">
                    ${row.netIncome.toLocaleString()}
                  </td>
                  <td className="p-3 text-right text-gray-600 hidden lg:table-cell font-mono text-xs">
                    ${avgSpend.toLocaleString()}
                  </td>
                  <td className="p-3 hidden md:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-emerald-600 h-1.5 rounded-full"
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
                <span className="font-bold text-gray-900">Total All Procedures</span>
                <span className="text-xs text-gray-500 ml-1">({filteredAndSortedRows.length})</span>
              </td>
              <td className="p-3 text-right font-bold text-gray-900">
                {totalCustomers}
              </td>
              <td className="p-3 text-right font-bold text-gray-900">
                <span className="bg-slate-200 text-slate-900 px-2 py-0.5 rounded-full text-xs font-bold">
                  {totalProcedures}
                </span>
              </td>
              <td className="p-3 text-right font-bold text-gray-700 hidden sm:table-cell">
                ${totalGrossIncome.toLocaleString()}
              </td>
              <td className="p-3 text-right font-bold text-red-600 hidden md:table-cell text-xs">
                {totalRefunds > 0 ? `-$${totalRefunds.toLocaleString()}` : "$0"}
              </td>
              <td className="p-3 text-right font-extrabold text-emerald-800 text-base">
                ${totalNetIncome.toLocaleString()}
              </td>
              <td className="p-3 text-right text-gray-700 hidden lg:table-cell font-mono text-xs font-bold">
                ${totalCustomers > 0 ? Math.round(totalNetIncome / totalCustomers).toLocaleString() : 0}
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
