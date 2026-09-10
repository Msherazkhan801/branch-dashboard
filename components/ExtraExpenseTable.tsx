"use client";

import { ExtraExpenseEntry, Branch } from "@/types";
import { BRANCH_COLORS } from "@/lib/constants";
import Authorized from "@/components/Authorized";

interface ExtraExpenseTableProps {
  entries: ExtraExpenseEntry[];
  onDelete: (id: string) => void;
  onEdit: (entry: ExtraExpenseEntry) => void;
}

export default function ExtraExpenseTable({ entries, onDelete, onEdit }: ExtraExpenseTableProps) {
  const handleDeleteWithConfirm = (id: string) => {
    if (window.confirm("Are you sure you want to delete this expense record?")) {
      onDelete(id);
    }
  };

  if (entries.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <h2 className="font-semibold text-gray-800 mb-1">Extra Expense Ledger</h2>
        <p className="text-sm text-gray-400">No extra expense records found for this period.</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
      <div className="overflow-x-auto max-h-80 overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 z-10 border-b border-gray-200">
            <tr className="text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
              <th className="p-3">Branch</th>
              <th className="p-3">Date</th>
              <th className="p-3">Category</th>
              <th className="p-3 text-right">Amount</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {entries.map((entry) => (
              <tr key={entry.id} className="hover:bg-gray-50 transition-colors">
                <td className="p-3 font-medium text-gray-900 whitespace-nowrap">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: BRANCH_COLORS[entry.branch as Branch] || "#16324F" }}
                    />
                    <span>{entry.branch}</span>
                  </div>
                </td>
                <td className="p-3 text-gray-600 font-mono text-xs whitespace-nowrap">
                  {entry.date}
                </td>
                <td className="p-3 whitespace-nowrap">
                  <span className="bg-slate-100 text-slate-800 text-xs px-2.5 py-1 rounded font-medium">
                    {entry.category}
                  </span>
                </td>
                <td className="p-3 text-right font-bold text-red-600 whitespace-nowrap">
                  ${entry.amount.toLocaleString()}
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-1.5">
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
                      >
                        Delete
                      </button>
                    </Authorized>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
