import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import type { ReactNode } from "react";

/**
 * Top-level providers shared by the entire app:
 * - React Query for async data caching (currently unused but ready for API wiring)
 * - Tooltip context (Radix)
 * - Toast notification systems
 * - React Router
 */
const queryClient = new QueryClient();

const AppProviders = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>{children}</BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default AppProviders;
