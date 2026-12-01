"use client";

import { useState } from "react";
import { Branch, ProductSaleEntry, ProductSaleType } from "@/types";
import { BRANCHES } from "@/lib/constants";

interface AddProductSaleModalProps {
  isOpen: boolean;
  type: ProductSaleType;
  onClose: () => void;
  onSave: (entry: Omit<ProductSaleEntry, "id">, id?: string) => void;
  initialEntry?: ProductSaleEntry | null;
  fixedBranch?: Branch;
}

const TYPE_LABEL: Record<ProductSaleType, string> = { derma: "Derma", clinic: "Pharmacy" };

export default function AddProductSaleModal(props: AddProductSaleModalProps) {
  if (!props.isOpen) return null;
  // Remount the form on each open so its state starts from the current entry
  return <ProductSaleForm key={props.initialEntry?.id ?? `new-${props.type}`} {...props} />;
}

function ProductSaleForm({ type, onClose, onSave, initialEntry = null, fixedBranch }: AddProductSaleModalProps) {
  const [branch, setBranch] = useState<Branch>(initialEntry?.branch ?? fixedBranch ?? BRANCHES[0]);
  const [date, setDate] = useState(initialEntry?.date ?? new Date().toISOString().split("T")[0]);
  const [costPrice, setCostPrice] = useState(initialEntry ? String(initialEntry.costPrice) : "");
  const [salePrice, setSalePrice] = useState(initialEntry ? String(initialEntry.salePrice) : "");

  const label = TYPE_LABEL[initialEntry?.type ?? type];
  const cost = Number(costPrice) || 0;
  const sale = Number(salePrice) || 0;
  const profit = sale - cost;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (costPrice === "" || salePrice === "" || isNaN(cost) || isNaN(sale)) return;
    onSave(
      { branch, date, type: initialEntry?.type ?? type, costPrice: cost, salePrice: sale },
      initialEntry?.id
    );
    onClose();
  };

  const inputCls =
    "w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#16324F]";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-800">
            {initialEntry ? `Edit ${label}` : `Add ${label}`}
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl leading-none">
            &times;
          </button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {!fixedBranch && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Branch</label>
              <select value={branch} onChange={(e) => setBranch(e.target.value as Branch)} className={inputCls}>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} required />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total Cost Price ($)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
              className={inputCls}
              placeholder="e.g. 300"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Total Sale Price ($)</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={salePrice}
              onChange={(e) => setSalePrice(e.target.value)}
              className={inputCls}
              placeholder="e.g. 500"
              required
            />
          </div>
          <div className="flex items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm">
            <span className="text-slate-500">Profit</span>
            <span className={`font-semibold ${profit >= 0 ? "text-green-600" : "text-red-600"}`}>
              ${profit.toLocaleString()}
            </span>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 text-sm text-white bg-[#16324F] rounded-lg hover:bg-[#0f2439]">
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
