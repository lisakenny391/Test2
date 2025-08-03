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
import { useUsername } from "@/hooks/useUsername";
import { web3Service } from "@/lib/web3";

interface ConfigForm {
  transferAmount: string;
  intervalSeconds: string;
  isAutoTransferEnabled: boolean;
}

export default function TransferConfiguration() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { username } = useUsername();

  const { data: config } = useQuery({
    queryKey: ["transfer-config", username],
    queryFn: async () => {
      if (!username) return null;
      const response = await apiRequest("GET", `/api/transfer-config/${username}`);
      return response.json();
    },
    enabled: !!username,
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
      if (!username) throw new Error("Username required");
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

  const onSubmit = (data: ConfigForm) => {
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
                  value: 0.5,
                  message: "Minimum interval is 0.5 seconds"
                }
              })}
              type="number"
              min="0.5"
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
