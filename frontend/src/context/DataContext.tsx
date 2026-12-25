import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import api from "../api";
import { useAuth } from "./AuthContext";
import type { Category } from "../types";

interface DataContextValue {
  categories: Category[];
  loadingCategories: boolean;
  dataVersion: number;
  refreshCategories: () => Promise<void>;
  invalidateData: () => void;
  getCategoryName: (id: number) => string;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [dataVersion, setDataVersion] = useState(0);

  const refreshCategories = useCallback(async () => {
    if (!isAuthenticated) {
      setCategories([]);
      return;
    }
    setLoadingCategories(true);
    try {
      const response = await api.get<Category[]>("/categories/");
      setCategories(response.data);
    } catch {
      // Errors surface in the active page
    } finally {
      setLoadingCategories(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthenticated) {
      refreshCategories();
    } else {
      setCategories([]);
    }
  }, [isAuthenticated, refreshCategories]);

  const invalidateData = useCallback(() => {
    setDataVersion((v) => v + 1);
    refreshCategories();
  }, [refreshCategories]);

  const getCategoryName = useCallback(
    (id: number) =>
      categories.find((cat) => cat.id === id)?.name || "Uncategorized",
    [categories]
  );

  return (
    <DataContext.Provider
      value={{
        categories,
        loadingCategories,
        dataVersion,
        refreshCategories,
        invalidateData,
        getCategoryName,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) {
    throw new Error("useData must be used inside DataProvider");
  }
  return ctx;
}
