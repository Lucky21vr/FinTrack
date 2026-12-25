export type TransactionType = "income" | "expense";
export type FrequencyType = "weekly" | "monthly" | "yearly";

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  created_at?: string | null;
}

export interface Category {
  id: number;
  name: string;
  category_type: TransactionType;
  transaction_count?: number;
  budget_count?: number;
  recurring_count?: number;
}

export interface Transaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: TransactionType;
  description?: string | null;
  transaction_date: string;
  category_id: number;
  recurring_transaction_id?: number | null;
  created_at?: string | null;
  category?: {
    id: number;
    name: string;
    category_type: TransactionType;
  } | null;
}

export interface Budget {
  id: number;
  amount_paise: number;
  month: number;
  year: number;
  category_id: number;
}

export interface RecurringTransaction {
  id: number;
  title: string;
  amount_paise: number;
  transaction_type: TransactionType;
  description: string | null;
  frequency: FrequencyType;
  start_date: string;
  next_due_date: string;
  end_date: string | null;
  category_id: number;
  is_active: boolean;
  created_at?: string | null;
}

export interface CategoryBreakdownItem {
  category_id: number;
  category_name: string;
  total_paise: number;
}

export interface AnalyticsSummary {
  period: {
    month: number | null;
    year: number | null;
  };
  total_income_paise: number;
  total_expenses_paise: number;
  balance_paise: number;
  savings_rate: number;
  category_breakdown: CategoryBreakdownItem[];
}

export interface TrendPoint {
  year: number;
  month: number;
  income_paise: number;
  expenses_paise: number;
  balance_paise: number;
}

export interface AnalyticsTrends {
  months: TrendPoint[];
}
