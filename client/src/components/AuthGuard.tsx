import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useSimpleAuth } from "@/hooks/useSimpleAuth";

interface AuthGuardProps {
  children: React.ReactNode;
}

export default function AuthGuard({ children }: AuthGuardProps) {
  const [inputUsername, setInputUsername] = useState("");
  const { isAuthenticated, isLoading, login } = useSimpleAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!inputUsername.trim()) {
      toast({
        title: "Username Required",
        description: "Please enter a username to access your wallet.",
        variant: "destructive",
      });
      return;
    }

    try {
      login(inputUsername);
      toast({
        title: "Success", 
        description: "Access granted! Welcome to your wallet dashboard.",
      });
    } catch (error: any) {
      toast({
        title: "Invalid Username",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-gray-800 border-gray-700">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
              Multi-Chain Wallet
            </CardTitle>
            <CardDescription>
              Enter a username to access your persistent wallet dashboard with automated transfers
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="username" className="text-gray-300">Username</Label>
                <Input
                  id="username"
                  type="text"
                  placeholder="Enter your username"
                  value={inputUsername}
                  onChange={(e) => setInputUsername(e.target.value)}
                  autoFocus
                  data-testid="input-username"
                />
              </div>
              <Button type="submit" className="w-full" data-testid="button-access-dashboard">
                Access Dashboard
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-muted-foreground">
              <p>Your username is used to securely store wallet data and configurations.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}