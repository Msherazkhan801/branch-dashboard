export type Branch = "Branch 1" | "Branch 2" | "Branch 3" | "Branch 4";
export type BranchSlug = "branch-1" | "branch-2" | "branch-3" | "branch-4";
export type Period = "daily" | "weekly" | "monthly" | "yearly";

export interface IncomeEntry {
  id: string;
  branch: Branch;
  date: string;
  amount: number;
}

export interface ClassIncomeEntry {
  id: string;
  branch: Branch;
  date: string;
  procClass: string;
  procedures: number;
  customers: number;
  income: number;
  returnedCustomers: number;
  returnedAmount: number;
}

export interface ExtraExpenseEntry {
  id: string;
  branch: Branch;
  date: string;
  category: string;
  amount: number;
}

export interface HeadOfficeExpenseEntry {
  id: string;
  date: string;
  category: string;
  amount: number;
}

export interface ClassExpenseEntry {
  id: string;
  branch: Branch;
  date: string;
  procClass: string;
  procedures: number;
  customers: number;
  expense: number;
}

export interface BranchStats {
  income: number;
  expense: number;
  procedures: number;
  customers: number;
}

export type BranchStatsMap = Record<Branch, BranchStats>;

export interface TrendDataPoint {
  label: string;
  income: number;
  expense: number;
  procedures: number;
  customers: number;
}

export type ProductSaleType = "derma" | "clinic";

export interface ProductSaleEntry {
  id: string;
  branch: Branch;
  date: string;
  type: ProductSaleType;
  costPrice: number;
  salePrice: number;
}

/** Figures captured at the moment a CEO deduction was saved (used to reprint its receipt). */
export interface CeoDeductionSnapshot {
  periodLabel: string;
  totalIncome: number;
  totalExpenses: number;
  branchExpenses?: number;
  headOfficeExpenses?: number;
  dermaProfit: number;
  pharmacyProfit: number;
  operatingProfit: number;
}

export interface CeoDeductionEntry {
  id: string;
  date: string; // YYYY-MM-DD the deduction applies to
  amount: number;
  note: string;
  createdAt: string; // ISO timestamp
  createdBy: string;
  updatedAt?: string;
  snapshot: CeoDeductionSnapshot;
}
