import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Settings } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
// Removed username authentication
import { web3Service } from "@/lib/web3";

interface ConfigForm {
  transferAmount: string;
  intervalSeconds: string;
  isAutoTransferEnabled: boolean;
}

export default function TransferConfiguration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const username = 'default_user'; // No authentication needed

  const { data: config } = useQuery({
    queryKey: ["transfer-config", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/transfer-config/${username}`);
      return response.json();
    },
  });

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<ConfigForm>({
    defaultValues: {
      transferAmount: "0.1",
      intervalSeconds: "60",
      isAutoTransferEnabled: false,
    },
  });

  const isAutoTransferEnabled = watch("isAutoTransferEnabled");

  useEffect(() => {
    if (config) {
      setValue("transferAmount", config.transferAmount);
      setValue("intervalSeconds", config.intervalSeconds);
      setValue("isAutoTransferEnabled", config.isAutoTransferEnabled);
    }
  }, [config, setValue]);

  const updateConfigMutation = useMutation({
    mutationFn: async (data: ConfigForm) => {
      const response = await apiRequest("POST", "/api/transfer-config", { ...data, username });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["transfer-config", username] });
      queryClient.invalidateQueries({ queryKey: ["/api/transfers/status"] });
      queryClient.invalidateQueries({ queryKey: ["system-logs", username] });
      toast({
        title: "Configuration Updated",
        description: "Transfer settings saved successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Update Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Enhanced validation and calculation functions
  const validateTransferAmount = (amount: string): string | null => {
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return "Amount must be a positive number";
    if (num < 0.001) return "Amount must be at least 0.001 for gas fees";
    if (num > 1000) return "Amount cannot exceed 1000 for safety";
    return null;
  };

  const validateInterval = (interval: string): string | null => {
    const num = parseFloat(interval);
    if (isNaN(num) || num < 0.2) return "Minimum interval is 0.2 seconds";
    if (num > 86400) return "Maximum interval is 24 hours (86400 seconds)";
    return null;
  };

  const calculateEstimatedTransactions = (amount: string, walletBalances?: any[]): number => {
    if (!walletBalances || walletBalances.length === 0) {
      // Fallback estimate if no wallet data available
      const avgBalance = 0.5;
      const transferAmount = parseFloat(amount) || 0.1;
      const gasFeeCost = 0.001;
      const minTransferAmount = 0.00001;
      const actualTransferAmount = Math.max(transferAmount, minTransferAmount);
      const totalCostPerTx = actualTransferAmount + gasFeeCost;
      return Math.max(0, Math.floor(avgBalance / totalCostPerTx));
    }

    // Use actual wallet balances for precise calculation
    const transferAmount = parseFloat(amount) || 0.1;
    const gasFeeCost = 0.001;
    const minTransferAmount = 0.00001;
    const actualTransferAmount = Math.max(transferAmount, minTransferAmount);
    const totalCostPerTx = actualTransferAmount + gasFeeCost;
    
    let totalRemaining = 0;
    walletBalances.forEach(wallet => {
      const balance = parseFloat(wallet.balance) || 0;
      const remaining = Math.max(0, Math.floor(balance / totalCostPerTx));
      totalRemaining += remaining;
    });
    
    // Apply safety margin
    return Math.floor(totalRemaining * 0.95);
  };

  const onSubmit = (data: ConfigForm) => {
    // Enhanced validation before submission
    const amountError = validateTransferAmount(data.transferAmount);
    const intervalError = validateInterval(data.intervalSeconds);
    
    if (amountError) {
      toast({
        title: "Invalid Amount",
        description: amountError,
        variant: "destructive",
      });
      return;
    }
    
    if (intervalError) {
      toast({
        title: "Invalid Interval",
        description: intervalError,
        variant: "destructive",
      });
      return;
    }
    
    updateConfigMutation.mutate(data);
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Settings className="text-yellow-500 text-xl mr-3" />
          Transfer Settings
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <Label className="text-gray-300 mb-2">Transfer Amount ({web3Service.getCurrentNetwork().currency})</Label>
            <Input
              {...register("transferAmount", { 
                required: "Amount is required",
                pattern: {
                  value: /^\d+(\.\d+)?$/,
                  message: "Must be a valid number"
                }
              })}
              placeholder="0.1"
              className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            />
            {errors.transferAmount && (
              <p className="text-red-400 text-sm mt-1">{errors.transferAmount.message}</p>
            )}
          </div>

          <div>
            <Label className="text-gray-300 mb-2">Transfer Interval (seconds)</Label>
            <Input
              {...register("intervalSeconds", { 
                required: "Interval is required",
                min: {
                  value: 0.2,
                  message: "Minimum interval is 0.2 seconds"
                }
              })}
              type="number"
              min="0.2"
              step="0.1"
              placeholder="1.0"
              className="bg-gray-700 border-gray-600 text-white placeholder-gray-400"
            />
            {errors.intervalSeconds && (
              <p className="text-red-400 text-sm mt-1">{errors.intervalSeconds.message}</p>
            )}
          </div>

          <div className="flex items-center justify-between">
            <Label className="text-gray-300">Auto Transfer</Label>
            <Switch
              checked={isAutoTransferEnabled}
              onCheckedChange={(checked) => setValue("isAutoTransferEnabled", checked)}
            />
          </div>

          <Button
            type="submit"
            disabled={updateConfigMutation.isPending}
            className="w-full bg-primary hover:bg-blue-600 text-white font-medium"
          >
            {updateConfigMutation.isPending ? "Updating..." : "Update Settings"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
