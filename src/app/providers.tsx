"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

export function Providers({ children }: { children: ReactNode }) {
  // Created with useState so the client is stable for the lifetime of the mount.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // Never pause mutations while offline (the default): a paused save
          // looks hung and is silently replayed on reconnect. Fail fast instead
          // and let the form show the error; the user retries explicitly.
          mutations: { networkMode: "always", retry: false },
        },
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
