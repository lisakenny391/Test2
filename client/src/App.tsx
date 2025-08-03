import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { encryption } from "./lib/encryption";
import Dashboard from "@/pages/dashboard";
import TelegramSettings from "@/pages/TelegramSettings";
import NotFound from "@/pages/not-found";
// Removed AuthGuard - direct access to application

// Initialize encryption session
encryption.initializeSession();

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/telegram" component={TelegramSettings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
