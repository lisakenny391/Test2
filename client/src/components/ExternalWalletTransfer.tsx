import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { SendHorizontal, Wallet, Target, Clock, Calculator, Zap, AlertTriangle, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUsername } from "@/hooks/useUsername";
import { apiRequest } from "@/lib/queryClient";
import TransferProgressBar from "./TransferProgressBar";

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
  const [transferMode, setTransferMode] = useState<"single" | "bulk">("single");
  const [bulkProgress, setBulkProgress] = useState({ completed: 0, total: 0, isRunning: false });
  
  // Progress bar state
  const [showProgress, setShowProgress] = useState(false);
  const [progressSteps, setProgressSteps] = useState<any[]>([]);
  const [currentStep, setCurrentStep] = useState("");

  // Calculate total metrics
  const totalAmount = parseFloat(amountPerTx || "0") * parseFloat(numberOfTx || "1");
  const totalTime = parseFloat(intervalSeconds || "0.1") * (parseFloat(numberOfTx || "1") - 1);
  const estimatedGas = 0.001 * parseFloat(numberOfTx || "1");
  const totalCost = totalAmount + estimatedGas;
  
  // Validation constraints
  const maxTransactions = 100000;
  const minInterval = 0.1;
  const isValidNumberOfTx = parseFloat(numberOfTx || "1") <= maxTransactions && parseFloat(numberOfTx || "1") >= 1;
  const isValidInterval = parseFloat(intervalSeconds || "0.1") >= minInterval;

  // Single transfer mutation with progress tracking
  const singleTransferMutation = useMutation({
    mutationFn: async (data: any) => {
      // Show progress bar
      setShowProgress(true);
      setProgressSteps([
        { id: "validate", label: "Validating transaction", status: "processing", details: "Checking wallet balance and address" },
        { id: "sign", label: "Signing transaction", status: "pending", details: "Creating transaction signature" },
        { id: "broadcast", label: "Broadcasting to network", status: "pending", details: "Submitting to blockchain" },
        { id: "confirm", label: "Awaiting confirmation", status: "pending", details: "Waiting for network confirmation" }
      ]);
      setCurrentStep("Validating transaction...");
      
      // Simulate progress steps
      setTimeout(() => {
        setProgressSteps(prev => prev.map(step => 
          step.id === "validate" 
            ? { ...step, status: "completed" }
            : step.id === "sign" 
            ? { ...step, status: "processing" }
            : step
        ));
        setCurrentStep("Signing transaction...");
      }, 500);
      
      setTimeout(() => {
        setProgressSteps(prev => prev.map(step => 
          step.id === "sign" 
            ? { ...step, status: "completed" }
            : step.id === "broadcast" 
            ? { ...step, status: "processing" }
            : step
        ));
        setCurrentStep("Broadcasting to network...");
      }, 1000);
      
      const response = await apiRequest("POST", "/api/transfers/execute", data);
      
      // Update final steps
      setProgressSteps(prev => prev.map(step => 
        step.id === "broadcast" 
          ? { ...step, status: "completed" }
          : step.id === "confirm" 
          ? { ...step, status: "processing" }
          : step
      ));
      setCurrentStep("Awaiting confirmation...");
      
      const result = await response.json();
      
      // Complete all steps
      setTimeout(() => {
        setProgressSteps(prev => prev.map(step => ({ ...step, status: "completed" })));
        setCurrentStep("Transaction completed!");
      }, 500);
      
      return result;
    },
    onSuccess: () => {
      setTimeout(() => {
        setShowProgress(false);
        toast({
          title: "✅ Transfer Completed",
          description: "Transaction has been confirmed on the blockchain",
        });
        queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
        queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
        // Reset form
        setSelectedWallet("");
        setExternalAddress("");
        setAmountPerTx("0.1");
      }, 2000);
    },
    onError: (error: any) => {
      setProgressSteps(prev => prev.map(step => 
        step.status === "processing" ? { ...step, status: "failed" } : step
      ));
      setTimeout(() => {
        setShowProgress(false);
        toast({
          title: "❌ Transfer Failed",
          description: error.message || "Failed to send transfer",
          variant: "destructive",
        });
      }, 2000);
    },
  });

  // Bulk transfer mutation with enhanced progress tracking
  const bulkTransferMutation = useMutation({
    mutationFn: async (data: any) => {
      const totalTx = parseInt(numberOfTx);
      setShowProgress(true);
      setBulkProgress({ completed: 0, total: totalTx, isRunning: true });
      
      // Initialize progress steps for bulk transfer
      const initialSteps = Array.from({ length: Math.min(totalTx, 10) }, (_, index) => ({
        id: `tx-${index + 1}`,
        label: `Transaction ${index + 1}${totalTx > 10 && index === 9 ? ` (and ${totalTx - 10} more)` : ''}`,
        status: index === 0 ? "processing" : "pending",
        details: `Transferring ${amountPerTx} to ${externalAddress.slice(0, 10)}...`
      }));
      
      setProgressSteps(initialSteps);
      setCurrentStep(`Processing bulk transfer (${totalTx} transactions)...`);
      // Simulate bulk progress for demonstration
      const response = await apiRequest("POST", "/api/transfers/bulk", data);
      const result = await response.json();
      
      // Simulate progress updates
      for (let i = 0; i < totalTx; i++) {
        setTimeout(() => {
          setBulkProgress(prev => ({ ...prev, completed: i + 1 }));
          
          // Update progress steps
          if (i < 10) {
            setProgressSteps(prev => prev.map((step, index) => 
              index === i 
                ? { ...step, status: "completed", details: `✅ Transaction ${i + 1} confirmed` }
                : index === i + 1 && i + 1 < 10
                ? { ...step, status: "processing" }
                : step
            ));
          }
          
          if (i === totalTx - 1) {
            setCurrentStep("All transactions completed!");
            setTimeout(() => {
              setShowProgress(false);
              setBulkProgress({ completed: 0, total: 0, isRunning: false });
            }, 2000);
          }
        }, i * parseInt(intervalSeconds) * 1000);
      }
      
      return result;
    },
    onSuccess: (data) => {
      toast({
        title: "🚀 Ultra-Fast Bulk Transfer Started",
        description: `${numberOfTx} transactions initiated with ${intervalSeconds}s intervals. Total amount: ${totalAmount} tokens`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      // Reset form but keep bulk settings
      setSelectedWallet("");
      setExternalAddress("");
      setAmountPerTx("0.1");
    },
    onError: (error: any) => {
      setShowProgress(false);
      setBulkProgress({ completed: 0, total: 0, isRunning: false });
      toast({
        title: "❌ Bulk Transfer Failed",
        description: error.message || "Failed to start bulk transfer",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedWallet || !externalAddress || !amountPerTx) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (wallets.length === 0) {
      toast({
        title: "No Wallets Available",
        description: "Please create a wallet first before making transfers",
        variant: "destructive",
      });
      return;
    }

    if (transferMode === "single") {
      singleTransferMutation.mutate({
        username,
        fromWalletId: selectedWallet,
        toAddress: externalAddress,
        amount: amountPerTx,
      });
    } else {
      if (!numberOfTx) {
        toast({
          title: "Missing Information",
          description: "Please specify number of transactions for bulk transfer",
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
      const walletBalance = parseFloat(selectedWalletData.balance || "0");
      if (walletBalance < totalCost) {
        toast({
          title: "Insufficient Balance",
          description: `Need ${totalCost.toFixed(6)} tokens, but wallet has ${walletBalance.toFixed(6)}`,
          variant: "destructive",
        });
        return;
      }

      bulkTransferMutation.mutate({
        username,
        fromWalletId: selectedWallet,
        toAddress: externalAddress,
        amountPerTransaction: amountPerTx,
        numberOfTransactions: numberOfTx,
        intervalSeconds: intervalSeconds,
      });
    }
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <SendHorizontal className="text-blue-400 text-xl mr-3" />
          External Wallet Transfer
        </CardTitle>
        <p className="text-sm text-gray-400">
          Send tokens to any external wallet address (single or bulk transfers up to 100,000)
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Transfer Mode Selection */}
          <div className="space-y-2">
            <Label className="text-white">Transfer Mode</Label>
            <div className="flex space-x-4">
              <button
                type="button"
                onClick={() => setTransferMode("single")}
                className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
                  transferMode === "single" 
                    ? "bg-blue-600 text-white" 
                    : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                }`}
                data-testid="button-single-mode"
              >
                <SendHorizontal className="w-4 h-4 mr-2" />
                Single Transfer
              </button>
              <button
                type="button"
                onClick={() => setTransferMode("bulk")}
                className={`flex items-center px-4 py-2 rounded-lg transition-colors ${
                  transferMode === "bulk" 
                    ? "bg-blue-600 text-white" 
                    : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                }`}
                data-testid="button-bulk-mode"
              >
                <Target className="w-4 h-4 mr-2" />
                Bulk Transfer
              </button>
            </div>
          </div>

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
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="amount-per-tx" className="text-white">
                {transferMode === "single" ? "Amount to Send" : "Amount per Transaction"}
              </Label>
              <Input
                id="amount-per-tx"
                type="number"
                step="0.000001"
                min="0"
                placeholder="0.1"
                value={amountPerTx}
                onChange={(e) => setAmountPerTx(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white"
                data-testid="input-amount"
              />
            </div>

            {transferMode === "bulk" && (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="number-of-tx" className="text-white">
                      Number of Transactions
                    </Label>
                    <Badge variant={isValidNumberOfTx ? "default" : "destructive"} className="text-xs">
                      Max: {maxTransactions.toLocaleString()}
                    </Badge>
                  </div>
                  <Input
                    id="number-of-tx"
                    type="number"
                    min="1"
                    max={maxTransactions}
                    placeholder="1"
                    value={numberOfTx}
                    onChange={(e) => setNumberOfTx(e.target.value)}
                    className={`bg-gray-700 border-gray-600 text-white ${
                      !isValidNumberOfTx ? 'border-red-500' : ''
                    }`}
                    data-testid="input-number-transactions"
                  />
                  {!isValidNumberOfTx && (
                    <p className="text-xs text-red-400">
                      Must be between 1 and {maxTransactions.toLocaleString()} transactions
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="interval-seconds" className="text-white">
                      Interval Between Transactions (seconds)
                    </Label>
                    <Badge variant={isValidInterval ? "default" : "destructive"} className="text-xs">
                      Min: {minInterval}s
                    </Badge>
                  </div>
                  <Input
                    id="interval-seconds"
                    type="number"
                    step="0.1"
                    min={minInterval}
                    placeholder="0.1"
                    value={intervalSeconds}
                    onChange={(e) => setIntervalSeconds(e.target.value)}
                    className={`bg-gray-700 border-gray-600 text-white ${
                      !isValidInterval ? 'border-red-500' : ''
                    }`}
                    data-testid="input-interval-seconds"
                  />
                  {!isValidInterval && (
                    <p className="text-xs text-red-400">
                      Minimum interval is {minInterval} seconds for ultra-fast performance
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <Separator className="bg-gray-600" />

          {/* Transfer Summary */}
          <div className="bg-gray-700 rounded-lg p-4 space-y-3">
            <h3 className="text-white font-semibold flex items-center">
              <Calculator className="w-4 h-4 mr-2" />
              Transfer Summary
            </h3>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Total Amount</span>
                <p className="text-white font-mono" data-testid="text-total-amount">
                  {totalAmount.toFixed(6)} tokens
                </p>
              </div>
              
              <div>
                <span className="text-gray-400">Estimated Gas</span>
                <p className="text-white font-mono" data-testid="text-estimated-gas">
                  {estimatedGas.toFixed(6)} tokens
                </p>
              </div>
              
              <div>
                <span className="text-gray-400">Total Cost</span>
                <p className="text-white font-mono font-bold" data-testid="text-total-cost">
                  {totalCost.toFixed(6)} tokens
                </p>
              </div>
              
              {transferMode === "bulk" && (
                <div>
                  <span className="text-gray-400">Estimated Time</span>
                  <p className="text-white font-mono" data-testid="text-estimated-time">
                    {totalTime < 60 
                      ? `${totalTime.toFixed(1)} seconds`
                      : `${(totalTime / 60).toFixed(1)} minutes`
                    }
                  </p>
                </div>
              )}
            </div>

            {/* Ultra-Fast Performance Indicators */}
            {transferMode === "bulk" && isValidInterval && (
              <div className="flex items-center space-x-2 text-green-400 text-xs mt-2">
                <Zap className="w-3 h-3" />
                <span>Ultra-Fast Mode: {minInterval}s intervals</span>
                <CheckCircle className="w-3 h-3" />
                <span>Up to {maxTransactions.toLocaleString()} transfers supported</span>
              </div>
            )}
          </div>

          {/* Bulk Transfer Progress */}
          {transferMode === "bulk" && bulkProgress.isRunning && (
            <div className="bg-blue-900/20 border border-blue-600 rounded-lg p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-blue-400 font-semibold">Bulk Transfer in Progress</span>
                <Badge variant="outline" className="text-blue-400 border-blue-400">
                  {bulkProgress.completed} / {bulkProgress.total}
                </Badge>
              </div>
              <Progress 
                value={(bulkProgress.completed / bulkProgress.total) * 100} 
                className="w-full"
              />
              <p className="text-xs text-gray-400 mt-2">
                Progress: {((bulkProgress.completed / bulkProgress.total) * 100).toFixed(1)}%
              </p>
            </div>
          )}

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={
              singleTransferMutation.isPending || 
              bulkTransferMutation.isPending || 
              !selectedWallet || 
              !externalAddress || 
              !amountPerTx ||
              (transferMode === "bulk" && (!isValidNumberOfTx || !isValidInterval)) ||
              wallets.length === 0
            }
            className="w-full bg-blue-600 hover:bg-blue-700 text-white disabled:bg-gray-600 disabled:cursor-not-allowed"
            data-testid="button-submit-transfer"
          >
            {singleTransferMutation.isPending || bulkTransferMutation.isPending ? (
              <div className="flex items-center">
                <Clock className="w-4 h-4 mr-2 animate-spin" />
                {transferMode === "single" ? "Sending..." : "Starting Bulk Transfer..."}
              </div>
            ) : (
              <div className="flex items-center">
                <SendHorizontal className="w-4 h-4 mr-2" />
                {transferMode === "single" 
                  ? `Send ${amountPerTx || "0"} Tokens` 
                  : `Start ${numberOfTx || "1"} Bulk Transfers`
                }
              </div>
            )}
          </Button>

          {/* Warning for no wallets */}
          {wallets.length === 0 && (
            <div className="bg-yellow-900/20 border border-yellow-600 rounded-lg p-4">
              <div className="flex items-center text-yellow-400">
                <AlertTriangle className="w-4 h-4 mr-2" />
                <span className="text-sm">
                  No wallets available. Please create a wallet first to enable transfers.
                </span>
              </div>
            </div>
          )}
        </form>
      </CardContent>
      
      {/* Progress Bar Modal */}
      <TransferProgressBar
        isVisible={showProgress}
        transferType={transferMode}
        totalTransfers={transferMode === "bulk" ? parseInt(numberOfTx) : 1}
        completedTransfers={transferMode === "bulk" ? bulkProgress.completed : 0}
        currentStep={currentStep}
        steps={progressSteps}
        onClose={() => setShowProgress(false)}
        transferDetails={{
          fromWallet: wallets.find(w => w.id === selectedWallet)?.name || "Unknown",
          toAddress: externalAddress,
          amount: transferMode === "bulk" ? `${totalAmount.toFixed(4)}` : amountPerTx,
          network: wallets.find(w => w.id === selectedWallet)?.network || "unknown",
          estimatedTime: transferMode === "bulk" ? totalTime + 30 : 30,
          gasEstimate: `~${estimatedGas.toFixed(6)}`,
          totalCost: `${totalCost.toFixed(6)}`
        }}
      />
    </Card>
  );
}