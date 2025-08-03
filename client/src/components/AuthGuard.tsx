import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [username, setUsername] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    // Check if user has a stored username
    const storedUsername = localStorage.getItem("walletUsername");
    console.log("Checking stored username:", storedUsername);
    
    if (storedUsername && storedUsername.length > 0 && storedUsername !== "oneshotsx") {
      setUsername(storedUsername);
      setIsAuthenticated(true);
      console.log("User authenticated with username:", storedUsername);
    } else {
      // Clear any invalid usernames and force fresh state
      localStorage.clear(); // Clear all localStorage to reset state
      sessionStorage.clear(); // Also clear session storage
      console.log("Cleared all storage, requiring fresh login");
    }
    setIsLoading(false);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      toast({
        title: "Error",
        description: "Please enter a username",
        variant: "destructive",
      });
      return;
    }

    try {
      const cleanUsername = username.trim().toLowerCase();
      console.log("Attempting login with username:", cleanUsername);
      
      // Clear all storage first
      localStorage.clear();
      
      // Store username and notify backend
      await apiRequest("POST", "/api/auth/register-user", { username: cleanUsername });
      
      localStorage.setItem("walletUsername", cleanUsername);
      setUsername(cleanUsername);
      setIsAuthenticated(true);
      
      console.log("Login successful, username stored:", cleanUsername);
      
      // Small delay to ensure localStorage is written, then reload
      setTimeout(() => {
        window.location.reload();
      }, 100);
      
      toast({
        title: "Success",
        description: "Access granted! Welcome to your wallet dashboard.",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Registration failed",
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Multi-Chain Wallet
            </CardTitle>
            <CardDescription>
              Enter a username to access your persistent wallet dashboard with automated transfers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoFocus
                />
              </div>
              <Button type="submit" className="w-full" data-testid="button-access-dashboard">
                Access Dashboard
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-muted-foreground">
              <p>🔒 Persistent wallets across sessions</p>
              <p>🌐 Multi-blockchain support (Monad & Somnia)</p>
              <p>🤖 Telegram notifications for all activities</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}