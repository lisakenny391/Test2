import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Info, Eye, ExternalLink, RefreshCw, Copy, CopyCheck } from "lucide-react";
import { web3Service } from "@/lib/web3";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
// Removed username authentication

interface WalletStatusProps {
  onShowPrivateKey?: (walletId: string, walletName: string) => void;
}

export default function WalletStatus({ onShowPrivateKey }: WalletStatusProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const username = 'default_user'; // No authentication needed
  
  const { data: wallets } = useQuery({
    queryKey: ["wallets", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/wallets/${username}`);
      return response.json();
    },
    refetchInterval: 2000, // Ultra-fast 2 second refresh for balance updates
    staleTime: 1000, // Consider data stale after 1 second
  });

  const { data: config } = useQuery({
    queryKey: ["transfer-config", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/transfer-config/${username}`);
      return response.json();
    },
    staleTime: 5000, // Config changes less frequently
  });

  const walletArray = Array.isArray(wallets) ? wallets : [];
  const walletA = walletArray.find((w: any) => w.name === "Wallet A");
  const walletB = walletArray.find((w: any) => w.name === "Wallet B");

  const refreshBalance = async (address: string) => {
    try {
      // No authentication needed - using default user
      await apiRequest("POST", "/api/wallets/refresh-balances", { username });
      queryClient.invalidateQueries({ queryKey: ["wallets", username] });
      toast({
        title: "Balance Refreshed",
        description: `Updated balance for ${web3Service.formatAddress(address)}`,
      });
    } catch (error: any) {
      toast({
        title: "Refresh Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const copyAddress = async (address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      toast({
        title: "Address Copied",
        description: "Wallet address copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Failed to copy address to clipboard",
        variant: "destructive",
      });
    }
  };

  const WalletCard = ({ wallet, name }: { wallet: any; name: string }) => (
    <div className="mb-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-medium text-green-400">{name}</h3>
        <Badge className="bg-green-600 text-black">Active</Badge>
      </div>
      <div className="bg-gray-700 rounded-lg p-4 space-y-2">
        <div className="flex justify-between text-sm items-center">
          <span className="text-gray-400">Address:</span>
          <div className="flex items-center space-x-1">
            <span className="font-mono text-xs">
              {wallet?.address ? web3Service.formatAddress(wallet.address) : "N/A"}
            </span>
            {wallet?.address && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => copyAddress(wallet.address)}
                  className="text-primary hover:text-blue-300 p-1 h-auto"
                  title="Copy full address"
                >
                  <Copy className="w-3 h-3" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => web3Service.openInExplorer('address', wallet.address)}
                  className="text-primary hover:text-blue-300 p-1 h-auto"
                  title={`View on ${web3Service.getCurrentNetwork().name} Explorer`}
                >
                  <ExternalLink className="w-3 h-3" />
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="flex justify-between text-sm items-center">
          <span className="text-gray-400">Balance:</span>
          <div className="flex items-center space-x-2">
            <span className="font-medium">
              {wallet?.balance && wallet.balance !== "0" && wallet.balance !== "0.0" && wallet.balance !== "0.00000000" 
                ? `${web3Service.formatAmount(wallet.balance)} ${web3Service.getCurrentNetwork().currency}` 
                : `0.000 ${web3Service.getCurrentNetwork().currency}`}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refreshBalance(wallet?.address)}
              className="text-primary hover:text-blue-300 p-1 h-auto"
              title="Refresh Balance"
            >
              <RefreshCw className="w-3 h-3" />
            </Button>
          </div>
        </div>
        {/* Enhanced Remaining Transactions Calculation */}
        {wallet?.balance && config?.transferAmount && (
          <div className="flex justify-between text-sm items-center mt-2 p-2 bg-gray-600 rounded">
            <span className="text-gray-300">Remaining TX:</span>
            <div className="text-right">
              <div className="font-medium text-green-400">
                {(() => {
                  const balanceNum = parseFloat(wallet.balance) || 0;
                  const transferNum = parseFloat(config.transferAmount) || 0.1;
                  const gasFeeCost = 0.001; // Gas fee per transaction
                  const minTransferAmount = 0.00001; // Minimum transfer amount on both blockchains
                  const actualTransferAmount = Math.max(transferNum, minTransferAmount);
                  const totalCostPerTx = actualTransferAmount + gasFeeCost;
                  const remainingTx = Math.max(0, Math.floor(balanceNum / totalCostPerTx));
                  const safeRemaining = Math.floor(remainingTx * 0.95); // 5% safety margin
                  
                  return safeRemaining;
                })()}
              </div>
              <div className="text-xs text-gray-400">
                Cost: {config.transferAmount} + 0.001 gas
              </div>
            </div>
          </div>
        )}
        <div className="flex justify-between text-sm">
          <span className="text-gray-400">Private Key:</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onShowPrivateKey?.(wallet?.id, name)}
            className="text-primary hover:text-blue-300 text-xs p-0 h-auto"
          >
            <Eye className="w-3 h-3 mr-1" />
            Show
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Info className="text-primary text-xl mr-3" />
          Wallet Status
        </CardTitle>
      </CardHeader>
      <CardContent>
        {walletA ? (
          <WalletCard wallet={walletA} name="Wallet A" />
        ) : (
          <div className="mb-6 text-center text-gray-400">
            <p>Wallet A not found</p>
          </div>
        )}

        {walletB ? (
          <WalletCard wallet={walletB} name="Wallet B" />
        ) : (
          <div className="text-center text-gray-400">
            <p>Wallet B not found</p>
          </div>
        )}

        {!walletA && !walletB && (
          <div className="text-center text-gray-400 py-8">
            <p className="text-sm">No wallets found. Generate or import wallets to get started.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
