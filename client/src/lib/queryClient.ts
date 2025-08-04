import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  // Create AbortController for timeout handling with proper cleanup
  const controller = new AbortController();
  let timeoutId: NodeJS.Timeout | null = null;
  
  try {
    // Set timeout only if not already aborted
    if (!controller.signal.aborted) {
      timeoutId = setTimeout(() => {
        if (!controller.signal.aborted) {
          controller.abort('Request timeout after 3 seconds');
        }
      }, 3000); // Ultra-fast 3-second timeout for maximum speed
    }

    const res = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : {},
      body: data ? JSON.stringify(data) : undefined,
      credentials: "include",
      signal: controller.signal,
    });

    if (timeoutId) clearTimeout(timeoutId);
    await throwIfResNotOk(res);
    return res;
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Request timeout after 3 seconds');
    }
    throw error;
  }
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Create AbortController for timeout handling with proper cleanup
    const controller = new AbortController();
    let timeoutId: NodeJS.Timeout | null = null;
    
    try {
      // Set timeout only if not already aborted
      if (!controller.signal.aborted) {
        timeoutId = setTimeout(() => {
          if (!controller.signal.aborted) {
            controller.abort('Request timeout after 3 seconds');
          }
        }, 3000); // Ultra-fast 3-second timeout for queries
      }
      
      const res = await fetch(queryKey.join("/") as string, {
        credentials: "include",
        signal: controller.signal,
      });
      
      if (timeoutId) clearTimeout(timeoutId);

      if (unauthorizedBehavior === "returnNull" && res.status === 401) {
        return null;
      }

      await throwIfResNotOk(res);
      return await res.json();
    } catch (error) {
      if (timeoutId) clearTimeout(timeoutId);
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timeout after 3 seconds');
      }
      throw error;
    }
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 500, // 0.5 seconds for ultra-fast cache invalidation
      gcTime: 300000, // 5 minutes garbage collection
      retry: 2, // Limited retries for ultra-fast responses
      retryDelay: attemptIndex => Math.min(1000 * 2 ** attemptIndex, 2000), // Max 2 second delay
    },
    mutations: {
      retry: 1, // Single retry for mutations
      retryDelay: 500, // 0.5 second delay for ultra-fast retry
    },
  },
});
