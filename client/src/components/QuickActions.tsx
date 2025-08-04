import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Zap, RefreshCw } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function QuickActions() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: wallets } = useQuery({
    queryKey: ["wallets", "default_user"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/wallets/default_user");
      return response.json();
    },
    refetchInterval: 2000, // Ultra-fast refresh
    staleTime: 1000,
  });

  const { data: config } = useQuery({
    queryKey: ["transfer-config", "default_user"],
    queryFn: async () => {
      const response = await apiRequest("GET", "/api/transfer-config/default_user");
      return response.json();
    },
    staleTime: 5000, // Config changes less frequently
  });

  const walletA = wallets?.find((w: any) => w.name === "Wallet A");
  const walletB = wallets?.find((w: any) => w.name === "Wallet B");

  const manualTransferMutation = useMutation({
    mutationFn: async ({ fromWalletId, toAddress, amount }: {
      fromWalletId: string;
      toAddress: string;
      amount: string;
    }) => {
      const response = await apiRequest("POST", "/api/transactions/manual", {
        fromWalletId,
        toAddress,
        amount,
        username: "default_user",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transactions", "default_user"] });
      queryClient.invalidateQueries({ queryKey: ["wallets", "default_user"] });
      queryClient.invalidateQueries({ queryKey: ["system-logs", "default_user"] });
      toast({
        title: "Transfer Initiated",
        description: "Manual transfer started successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Transfer Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const refreshBalancesMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/wallets/refresh/balance", {
        username: "default_user"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["wallets", "default_user"] });
      toast({
        title: "Balances Updated",
        description: "Wallet balances refreshed successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Refresh Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleTransferAtoB = () => {
    if (!walletA || !walletB || !config) return;
    
    manualTransferMutation.mutate({
      fromWalletId: walletA.id,
      toAddress: walletB.address,
      amount: config.transferAmount || "0.1",
    });
  };

  const handleTransferBtoA = () => {
    if (!walletA || !walletB || !config) return;
    
    manualTransferMutation.mutate({
      fromWalletId: walletB.id,
      toAddress: walletA.address,
      amount: config.transferAmount || "0.1",
    });
  };

  const areWalletsReady = walletA && walletB && config;

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Zap className="text-yellow-500 text-xl mr-3" />
          Quick Actions
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          onClick={handleTransferAtoB}
          disabled={!areWalletsReady || manualTransferMutation.isPending}
          className="w-full bg-primary hover:bg-blue-600 text-white text-sm"
        >
          {manualTransferMutation.isPending ? "Transferring..." : "A → B Transfer"}
        </Button>
        
        <Button
          onClick={handleTransferBtoA}
          disabled={!areWalletsReady || manualTransferMutation.isPending}
          className="w-full bg-primary hover:bg-blue-600 text-white text-sm"
        >
          {manualTransferMutation.isPending ? "Transferring..." : "B → A Transfer"}
        </Button>
        
        <Button
          onClick={() => refreshBalancesMutation.mutate()}
          disabled={refreshBalancesMutation.isPending}
          variant="outline"
          className="w-full bg-gray-600 hover:bg-gray-500 text-white border-gray-500 text-sm"
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshBalancesMutation.isPending ? 'animate-spin' : ''}`} />
          {refreshBalancesMutation.isPending ? "Refreshing..." : "Refresh Balances"}
        </Button>

        {!areWalletsReady && (
          <p className="text-xs text-gray-400 text-center mt-3">
            Generate or import wallets to enable transfers
          </p>
        )}
      </CardContent>
    </Card>
  );
}
