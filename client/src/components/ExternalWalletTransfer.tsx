import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { SendHorizontal, Wallet, Target, Clock, Calculator } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUsername } from "@/hooks/useUsername";
import { apiRequest } from "@/lib/queryClient";

interface ExternalWalletTransferProps {
  wallets: any[];
  config: any;
}

export default function ExternalWalletTransfer({ wallets, config }: ExternalWalletTransferProps) {
  const { toast } = useToast();
  const { username } = useUsername();
  const queryClient = useQueryClient();
  
  const [selectedWallet, setSelectedWallet] = useState<string>("");
  const [externalAddress, setExternalAddress] = useState("");
  const [amountPerTx, setAmountPerTx] = useState("0.1");
  const [numberOfTx, setNumberOfTx] = useState("1");
  const [intervalSeconds, setIntervalSeconds] = useState("0.1");

  // Calculate total metrics
  const totalAmount = parseFloat(amountPerTx) * parseFloat(numberOfTx);
  const totalTime = parseFloat(intervalSeconds) * (parseFloat(numberOfTx) - 1);
  const estimatedGas = 0.001 * parseFloat(numberOfTx);
  const totalCost = totalAmount + estimatedGas;

  const bulkTransferMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", "/api/transfers/bulk", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Bulk Transfer Started",
        description: `${numberOfTx} transactions scheduled with ${intervalSeconds}s intervals`,
      });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
      queryClient.invalidateQueries({ queryKey: ["wallets"] });
      // Reset form
      setSelectedWallet("");
      setExternalAddress("");
      setAmountPerTx("0.1");
      setNumberOfTx("1");
      setIntervalSeconds("0.1");
    },
    onError: (error: any) => {
      toast({
        title: "Transfer Failed",
        description: error.message || "Failed to start bulk transfer",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedWallet || !externalAddress || !amountPerTx || !numberOfTx) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    const selectedWalletData = wallets.find(w => w.id === selectedWallet);
    if (!selectedWalletData) {
      toast({
        title: "Wallet Not Found",
        description: "Selected wallet not found",
        variant: "destructive",
      });
      return;
    }

    // Validate balance
    const walletBalance = parseFloat(selectedWalletData.balance);
    if (walletBalance < totalCost) {
      toast({
        title: "Insufficient Balance",
        description: `Need ${totalCost.toFixed(6)} tokens, but wallet only has ${walletBalance.toFixed(6)}`,
        variant: "destructive",
      });
      return;
    }

    bulkTransferMutation.mutate({
      username,
      fromWalletId: selectedWallet,
      toAddress: externalAddress,
      amountPerTransaction: amountPerTx,
      numberOfTransactions: parseInt(numberOfTx),
      intervalSeconds: parseFloat(intervalSeconds),
    });
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <SendHorizontal className="text-blue-400 text-xl mr-3" />
          External Wallet Transfer
        </CardTitle>
        <p className="text-sm text-gray-400">
          Send multiple transactions to external wallets with customizable intervals
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Wallet Selection */}
          <div className="space-y-2">
            <Label htmlFor="wallet-select" className="text-white">
              <Wallet className="inline w-4 h-4 mr-2" />
              Select Source Wallet
            </Label>
            <Select value={selectedWallet} onValueChange={setSelectedWallet}>
              <SelectTrigger 
                className="bg-gray-700 border-gray-600 text-white"
                data-testid="select-source-wallet"
              >
                <SelectValue placeholder="Choose wallet to send from" />
              </SelectTrigger>
              <SelectContent className="bg-gray-700 border-gray-600">
                {wallets.map((wallet) => (
                  <SelectItem key={wallet.id} value={wallet.id}>
                    <div className="flex justify-between items-center w-full">
                      <span className="text-white">{wallet.name}</span>
                      <div className="flex items-center space-x-2 ml-4">
                        <Badge variant="outline" className="text-xs">
                          {parseFloat(wallet.balance).toFixed(4)} {wallet.network.toUpperCase()}
                        </Badge>
                        <span className="text-xs text-gray-400">
                          {wallet.address.slice(0, 6)}...{wallet.address.slice(-4)}
                        </span>
                      </div>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* External Address */}
          <div className="space-y-2">
            <Label htmlFor="external-address" className="text-white">
              <Target className="inline w-4 h-4 mr-2" />
              External Wallet Address
            </Label>
            <Input
              id="external-address"
              type="text"
              placeholder="0x..."
              value={externalAddress}
              onChange={(e) => setExternalAddress(e.target.value)}
              className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
              data-testid="input-external-address"
            />
          </div>

          {/* Transfer Configuration */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount-per-tx" className="text-white">
                Amount per Transaction
              </Label>
              <Input
                id="amount-per-tx"
                type="number"
                step="0.000001"
                min="0.00001"
                max="1000"
                value={amountPerTx}
                onChange={(e) => setAmountPerTx(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white"
                data-testid="input-amount-per-tx"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="number-of-tx" className="text-white">
                Number of Transactions
              </Label>
              <Input
                id="number-of-tx"
                type="number"
                min="1"
                max="100"
                value={numberOfTx}
                onChange={(e) => setNumberOfTx(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white"
                data-testid="input-number-of-tx"
              />
            </div>
          </div>

          {/* Interval Configuration */}
          <div className="space-y-2">
            <Label htmlFor="interval" className="text-white">
              <Clock className="inline w-4 h-4 mr-2" />
              Interval Between Transactions (seconds)
            </Label>
            <Input
              id="interval"
              type="number"
              step="0.1"
              min="0.1"
              max="3600"
              value={intervalSeconds}
              onChange={(e) => setIntervalSeconds(e.target.value)}
              className="bg-gray-700 border-gray-600 text-white"
              data-testid="input-interval-seconds"
            />
            <p className="text-xs text-gray-400">
              Minimum interval: 0.1 seconds for high-speed transfers
            </p>
          </div>

          <Separator className="bg-gray-600" />

          {/* Transfer Summary */}
          <div className="bg-gradient-to-r from-blue-900/30 to-purple-900/30 rounded-lg p-4 border border-blue-500/20">
            <div className="flex items-center mb-3">
              <Calculator className="text-blue-400 mr-2" />
              <span className="text-lg font-semibold text-white">Transfer Summary</span>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-gray-400">Total Amount</div>
                <div className="text-white font-medium">{totalAmount.toFixed(6)} tokens</div>
              </div>
              
              <div>
                <div className="text-gray-400">Estimated Gas</div>
                <div className="text-orange-400 font-medium">{estimatedGas.toFixed(6)} tokens</div>
              </div>
              
              <div>
                <div className="text-gray-400">Total Cost</div>
                <div className="text-red-400 font-medium">{totalCost.toFixed(6)} tokens</div>
              </div>
              
              <div>
                <div className="text-gray-400">Estimated Time</div>
                <div className="text-green-400 font-medium">{totalTime.toFixed(1)} seconds</div>
              </div>
            </div>
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={bulkTransferMutation.isPending || !selectedWallet || !externalAddress}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            data-testid="button-start-bulk-transfer"
          >
            {bulkTransferMutation.isPending ? (
              <div className="flex items-center">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Starting Transfer...
              </div>
            ) : (
              <div className="flex items-center">
                <SendHorizontal className="mr-2 h-4 w-4" />
                Start Bulk Transfer ({numberOfTx} transactions)
              </div>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}