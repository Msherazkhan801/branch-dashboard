"use client";

import { useState } from "react";
import { ClassIncomeEntry, Branch } from "@/types";
import { BRANCH_COLORS } from "@/lib/constants";
import Authorized from "@/components/Authorized";
import ReturnClassIncomeModal from "@/components/modals/ReturnClassIncomeModal";

interface ClasswiseTableProps {
  entries: ClassIncomeEntry[];
  onDelete: (id: string) => void;
  onReturn: (id: string, returnedCustomers: number, returnedAmount: number) => void;
  onEdit: (entry: ClassIncomeEntry) => void;
}

export default function ClasswiseTable({ entries, onDelete, onReturn, onEdit }: ClasswiseTableProps) {
  const [returnModalOpen, setReturnModalOpen] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<ClassIncomeEntry | null>(null);

  const handleReturnClick = (entry: ClassIncomeEntry) => {
    setSelectedEntry(entry);
    setReturnModalOpen(true);
  };

  const handleReturnClose = () => {
    setReturnModalOpen(false);
    setSelectedEntry(null);
  };

  // Quick action: return exactly 1 customer with proportional refund
  const handleReturnOne = (entry: ClassIncomeEntry) => {
    const remainingCustomers = entry.customers - (entry.returnedCustomers || 0);
    const remainingIncome = entry.income - (entry.returnedAmount || 0);
    if (remainingCustomers <= 0) {
      alert("No remaining customers to return for this entry.");
      return;
    }
    const perCustomerAmount = remainingIncome / remainingCustomers;
    const refund = Math.round(perCustomerAmount * 100) / 100;
    if (window.confirm(`Return 1 customer with a $${refund.toLocaleString()} refund?`)) {
      onReturn(entry.id, 1, refund);
    }
  };

  const handleDeleteWithConfirm = (id: string) => {
    if (window.confirm("Are you sure you want to delete this class income record?")) {
      onDelete(id);
    }
  };

  if (entries.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-1">Class-wise Income Ledger</h2>
        <p className="text-sm text-gray-400">No class income records found for this period.</p>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-gray-50 z-10 border-b border-gray-200">
              <tr className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                <th className="p-3">Branch</th>
                <th className="p-3">Date</th>
                <th className="p-3">Class / Procedure</th>
                <th className="p-3 text-center">Procedures</th>
                <th className="p-3 text-right">Customers</th>
                <th className="p-3 text-right">Net Income</th>
                <th className="p-3 text-center">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {entries.map((entry) => {
                const netIncome = entry.income - (entry.returnedAmount || 0);
                const hasReturns = (entry.returnedAmount || 0) > 0;
                const remainingCustomers = entry.customers - (entry.returnedCustomers || 0);
                const isFullyReturned = hasReturns && remainingCustomers <= 0;

                return (
                  <tr
                    key={entry.id}
                    className={`transition-colors ${
                      isFullyReturned
                        ? "bg-rose-50/50 hover:bg-rose-50"
                        : hasReturns
                        ? "bg-amber-50/40 hover:bg-amber-50/70"
                        : "hover:bg-gray-50"
                    }`}
                  >
                    {/* Branch */}
                    <td className="p-3 font-medium text-gray-900 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: BRANCH_COLORS[entry.branch as Branch] || "#16324F" }}
                        />
                        <span>{entry.branch}</span>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="p-3 text-gray-600 font-mono text-xs whitespace-nowrap">
                      {entry.date}
                    </td>

                    {/* Class */}
                    <td className="p-3 font-medium text-gray-800 whitespace-nowrap">
                      {entry.procClass}
                    </td>

                    {/* Procedures Count */}
                    <td className="p-3 text-center">
                      <span className="bg-slate-100 text-slate-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                        {entry.procedures}
                      </span>
                    </td>

                    {/* Customers Count */}
                    <td className="p-3 text-right font-medium text-gray-800 whitespace-nowrap">
                      {hasReturns ? (
                        <div className="flex items-center justify-end gap-1">
                          <span className="text-gray-400 line-through text-xs font-normal">
                            {entry.customers}
                          </span>
                          <span className={remainingCustomers > 0 ? "font-bold text-gray-900" : "text-rose-600 font-bold"}>
                            {remainingCustomers}
                          </span>
                        </div>
                      ) : (
                        <span>{entry.customers}</span>
                      )}
                    </td>

                    {/* Income */}
                    <td className="p-3 text-right whitespace-nowrap">
                      {hasReturns ? (
                        <div>
                          <div className="text-[11px] text-gray-400 line-through">
                            ${entry.income.toLocaleString()}
                          </div>
                          <div className="font-bold text-emerald-700">
                            ${netIncome.toLocaleString()}
                          </div>
                        </div>
                      ) : (
                        <span className="font-bold text-emerald-700">
                          ${entry.income.toLocaleString()}
                        </span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="p-3 text-center whitespace-nowrap">
                      {isFullyReturned ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                          Fully Refunded
                        </span>
                      ) : hasReturns ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-amber-100 text-amber-800 border border-amber-200">
                          Refunded (-${(entry.returnedAmount || 0).toLocaleString()})
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {!isFullyReturned && (
                          <Authorized permission="edit" fallback={null}>
                            <>
                              <button
                                onClick={() => handleReturnOne(entry)}
                                className="text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded px-2 py-1 transition-colors"
                                title="Quick return 1 customer with refund"
                              >
                                Return 1
                              </button>
                              <button
                                onClick={() => handleReturnClick(entry)}
                                className="text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 rounded px-2 py-1 transition-colors"
                                title="Custom return amount"
                              >
                                Return
                              </button>
                            </>
                          </Authorized>
                        )}

                        <Authorized permission="edit" fallback={null}>
                          <button
                            onClick={() => onEdit(entry)}
                            className="text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-300 rounded px-2 py-1 transition-colors"
                          >
                            Edit
                          </button>
                        </Authorized>

                        <Authorized permission="delete" fallback={null}>
                          <button
                            onClick={() => handleDeleteWithConfirm(entry.id)}
                            className="text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-300 rounded px-2 py-1 transition-colors"
                            title="Delete this record"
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

      <ReturnClassIncomeModal
        isOpen={returnModalOpen}
        onClose={handleReturnClose}
        onReturn={onReturn}
        entry={selectedEntry}
      />
    </>
  );
}
