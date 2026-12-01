/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useMemo } from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Bar } from "react-chartjs-2";
import { Branch, ProductSaleEntry } from "@/types";
import { BRANCHES } from "@/lib/constants";
import Authorized from "@/components/Authorized";

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface DermaClinicSectionProps {
  entries: ProductSaleEntry[];
  branchFilter?: Branch;
  /** Show only the entries table (no summary cards or chart) */
  tableOnly?: boolean;
  onEdit: (entry: ProductSaleEntry) => void;
  onDelete: (id: string) => void;
}

const sum = (list: ProductSaleEntry[], key: "costPrice" | "salePrice") =>
  list.reduce((s, e) => s + (e[key] || 0), 0);

export default function DermaClinicSection({ entries, branchFilter, tableOnly = false, onEdit, onDelete }: DermaClinicSectionProps) {
  const totals = useMemo(() => {
    const derma = entries.filter((e) => e.type === "derma");
    const clinic = entries.filter((e) => e.type === "clinic");
    return {
      derma: { cost: sum(derma, "costPrice"), sale: sum(derma, "salePrice") },
      clinic: { cost: sum(clinic, "costPrice"), sale: sum(clinic, "salePrice") },
    };
  }, [entries]);

  const chartData: any = useMemo(() => {
    if (branchFilter) {
      // Branch dashboard: Derma vs Pharmacy with cost / sale / profit
      return {
        labels: ["Derma", "Pharmacy"],
        datasets: [
          { label: "Cost Price", data: [totals.derma.cost, totals.clinic.cost], backgroundColor: "#E15554" },
          { label: "Sale Price", data: [totals.derma.sale, totals.clinic.sale], backgroundColor: "#1FA2A6" },
          {
            label: "Profit",
            data: [totals.derma.sale - totals.derma.cost, totals.clinic.sale - totals.clinic.cost],
            backgroundColor: "#2E9E5B",
          },
        ],
      };
    }
    // Main dashboard: per-branch comparison
    const byBranch = (b: Branch, type: "derma" | "clinic", key: "costPrice" | "salePrice") =>
      sum(entries.filter((e) => e.branch === b && e.type === type), key);
    return {
      labels: BRANCHES,
      datasets: [
        { label: "Derma Cost", data: BRANCHES.map((b) => byBranch(b, "derma", "costPrice")), backgroundColor: "#F4A3A2" },
        { label: "Derma Sale", data: BRANCHES.map((b) => byBranch(b, "derma", "salePrice")), backgroundColor: "#8B5CF6" },
        { label: "Pharmacy Cost", data: BRANCHES.map((b) => byBranch(b, "clinic", "costPrice")), backgroundColor: "#FBCB8A" },
        { label: "Pharmacy Sale", data: BRANCHES.map((b) => byBranch(b, "clinic", "salePrice")), backgroundColor: "#1FA2A6" },
      ],
    };
  }, [entries, branchFilter, totals]);

  const options: any = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: "top" as const, labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
      tooltip: { callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: $${Number(ctx.parsed.y).toLocaleString()}` } },
    },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (v: any) => `$${Number(v).toLocaleString()}` } },
    },
  };

  const cards = [
    { label: "Derma", ...totals.derma, accent: "text-purple-600" },
    { label: "Pharmacy", ...totals.clinic, accent: "text-teal-600" },
  ];

  return (
    <div className="mt-6">
      <h2 className="text-xl font-bold text-[#16324F] mb-3">💊 Derma &amp; Pharmacy</h2>

      {!tableOnly && (
      <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        {cards.map((c) => {
          const profit = c.sale - c.cost;
          return (
            <div key={c.label} className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <p className={`text-sm font-semibold ${c.accent}`}>{c.label}</p>
              <div className="grid grid-cols-3 gap-2 mt-2 text-sm">
                <div>
                  <p className="text-xs text-gray-500 uppercase">Cost</p>
                  <p className="font-bold text-red-600">${c.cost.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Sale</p>
                  <p className="font-bold text-green-600">${c.sale.toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 uppercase">Profit</p>
                  <p className={`font-bold ${profit >= 0 ? "text-green-700" : "text-red-700"}`}>
                    ${profit.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="font-semibold text-gray-800 mb-3">
          {branchFilter ? `${branchFilter} - Derma vs Pharmacy` : "Derma & Pharmacy by Branch"}
        </h3>
        <div className="h-72">
          <Bar data={chartData} options={options} />
        </div>
      </div>
      </>
      )}

      {tableOnly && entries.length === 0 && (
        <p className="text-sm text-gray-400 bg-white rounded-xl border border-gray-200 p-4">No derma or pharmacy entries yet.</p>
      )}

      {entries.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden mt-4">
          <div className="p-4 border-b border-gray-100">
            <h3 className="font-semibold text-gray-800">Derma &amp; Pharmacy Entries</h3>
          </div>
          <div className="overflow-x-auto max-h-64 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-gray-50">
                <tr className="text-left text-xs text-gray-500 uppercase tracking-wider">
                  <th className="p-3">Type</th>
                  <th className="p-3">Branch</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Cost Price</th>
                  <th className="p-3">Sale Price</th>
                  {!tableOnly && <th className="p-3">Profit</th>}
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const profit = e.salePrice - e.costPrice;
                  return (
                    <tr key={e.id} className="border-t border-gray-100 hover:bg-gray-50">
                      <td className="p-3">{e.type === "clinic" ? "Pharmacy" : "Derma"}</td>
                      <td className="p-3">{e.branch}</td>
                      <td className="p-3">{e.date}</td>
                      <td className="p-3 text-red-600">${e.costPrice.toLocaleString()}</td>
                      <td className="p-3 text-green-600">${e.salePrice.toLocaleString()}</td>
                      {!tableOnly && (
                        <td className={`p-3 font-medium ${profit >= 0 ? "text-green-700" : "text-red-700"}`}>
                          ${profit.toLocaleString()}
                        </td>
                      )}
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <Authorized permission="edit" fallback={null}>
                            <button
                              onClick={() => onEdit(e)}
                              className="text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded px-2 py-1"
                            >
                              Edit
                            </button>
                          </Authorized>
                          <Authorized permission="delete" fallback={null}>
                            <button
                              onClick={() => {
                                if (window.confirm(`Delete this ${e.type === "clinic" ? "pharmacy" : "derma"} entry?`)) onDelete(e.id);
                              }}
                              className="text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-300 rounded px-2 py-1"
                            >
                              Delete
                            </button>
                          </Authorized>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
