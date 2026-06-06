"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

type QueryKey = readonly unknown[];
type QueryStatus = "pending" | "success" | "error";

type QueryState<TData> = {
  data?: TData;
  error?: Error;
  status: QueryStatus;
  updatedAt: number;
};

type QueryOptions<TData> = {
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  enabled?: boolean;
  refetchInterval?: number | false;
};

type QueryResult<TData> = QueryState<TData> & {
  isLoading: boolean;
  isFetching: boolean;
  refetch: () => Promise<void>;
};

export class QueryClient {
  cache = new Map<string, QueryState<unknown>>();
  private listeners = new Set<() => void>();
  private invalidations = new Set<string>();

  getKey(key: QueryKey) {
    return JSON.stringify(key);
  }

  getQueryData<TData>(key: QueryKey) {
    return this.cache.get(this.getKey(key))?.data as TData | undefined;
  }

  setQueryData<TData>(key: QueryKey, value: TData) {
    this.cache.set(this.getKey(key), {
      data: value,
      status: "success",
      updatedAt: Date.now(),
    });
    this.notify();
  }

  setQueryState<TData>(key: QueryKey, state: QueryState<TData>) {
    this.cache.set(this.getKey(key), state);
    this.notify();
  }

  getQueryState<TData>(key: QueryKey) {
    return this.cache.get(this.getKey(key)) as QueryState<TData> | undefined;
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  invalidateQueries = (options?: { queryKey?: QueryKey }) => {
    const key = options?.queryKey ? this.getKey(options.queryKey) : "";
    this.invalidations.add(key);
    this.notify();
  };

  consumeInvalidation(key: QueryKey) {
    const exactKey = this.getKey(key);
    const invalidated =
      this.invalidations.delete(exactKey) || this.invalidations.delete("");
    return invalidated;
  }

  clear() {
    this.cache.clear();
    this.invalidations.clear();
    this.notify();
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }
}

const QueryClientContext = createContext<QueryClient | null>(null);

export function QueryClientProvider({
  client,
  children,
}: {
  client: QueryClient;
  children: ReactNode;
}) {
  return (
    <QueryClientContext.Provider value={client}>
      {children}
    </QueryClientContext.Provider>
  );
}

export function useQueryClient() {
  const client = useContext(QueryClientContext);
  if (!client) {
    throw new Error("useQueryClient must be used inside QueryClientProvider");
  }
  return client;
}

export function useQuery<TData>({
  queryKey,
  queryFn,
  enabled = true,
  refetchInterval = false,
}: QueryOptions<TData>): QueryResult<TData> {
  const client = useQueryClient();
  const key = JSON.stringify(queryKey);
  const [, setTick] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const queryFnRef = useRef(queryFn);
  queryFnRef.current = queryFn;

  useEffect(() => client.subscribe(() => setTick((value) => value + 1)), [client]);

  const refetch = useCallback(async () => {
    if (!enabled) return;
    const current = client.getQueryState<TData>(queryKey);
    setIsFetching(true);
    if (!current) {
      client.setQueryState<TData>(queryKey, {
        status: "pending",
        updatedAt: Date.now(),
      });
    }

    try {
      const data = await queryFnRef.current();
      client.setQueryState<TData>(queryKey, {
        data,
        status: "success",
        updatedAt: Date.now(),
      });
    } catch (error) {
      client.setQueryState<TData>(queryKey, {
        data: current?.data,
        error: error instanceof Error ? error : new Error("Query failed"),
        status: "error",
        updatedAt: Date.now(),
      });
    } finally {
      setIsFetching(false);
    }
  }, [client, enabled, queryKey]);

  useEffect(() => {
    if (!enabled) return;
    const current = client.getQueryState<TData>(queryKey);
    if (!current || client.consumeInvalidation(queryKey)) {
      void refetch();
    }
  }, [client, enabled, key, refetch, queryKey]);

  useEffect(() => {
    if (!enabled || !refetchInterval) return;
    const interval = window.setInterval(() => void refetch(), refetchInterval);
    return () => window.clearInterval(interval);
  }, [enabled, refetch, refetchInterval]);

  const state = client.getQueryState<TData>(queryKey) ?? {
    status: "pending" as const,
    updatedAt: 0,
  };

  return {
    ...state,
    isLoading: state.status === "pending" && !state.data,
    isFetching,
    refetch,
  };
}
