import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Shield, Trash2, Play, StopCircle } from "lucide-react";
import { encryption } from "@/lib/encryption";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

export default function SecuritySettings() {
  const [autoLock, setAutoLock] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("30");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: transferStatus } = useQuery<{
    isEmergencyStopped?: boolean;
    isRunning?: boolean;
    isTransferInProgress?: boolean;
  }>({
    queryKey: ["/api/transfers/status"],
    refetchInterval: 1000,
  });

  const clearKeysMutation = useMutation({
    mutationFn: async () => {
      encryption.clearSecureStorage();
      return { success: true };
    },
    onSuccess: () => {
      toast({
        title: "Keys Cleared",
        description: "All stored private keys have been securely deleted.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Clear Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const emergencyStopMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/transfers/emergency-stop", {
        username: "default_user"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transfers/status"] });
      toast({
        title: "Emergency Stop Activated",
        description: "All automatic transfers have been stopped immediately.",
        variant: "destructive",
      });
    },
  });

  const resumeTransfersMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/transfers/resume", {
        username: "default_user"
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transfers/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/transfer-config"] });
      toast({
        title: "Transfers Resumed",
        description: "Emergency stop lifted and automatic transfers resumed.",
      });
    },
  });

  const handleClearKeys = () => {
    if (confirm("Are you sure you want to clear all stored private keys? This action cannot be undone.")) {
      clearKeysMutation.mutate();
    }
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Shield className="text-yellow-500 text-xl mr-3" />
          Security Settings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Key Encryption</span>
          <Badge className="bg-green-600 text-black">Enabled</Badge>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-300">Auto-Lock</span>
          <Switch
            checked={autoLock}
            onCheckedChange={setAutoLock}
          />
        </div>

        <div>
          <Label className="text-gray-300 mb-2">Auto Session Timeout (DISABLED for ultra-fast access)</Label>
          <Input
            type="text"
            value="Never Expires - Ultra-Speed Mode"
            disabled
            className="bg-gray-900 border-gray-600 text-green-400 text-sm font-mono"
          />
          <p className="text-xs text-gray-400 mt-1">Sessions never expire automatically for maximum performance and convenience.</p>
        </div>

        {/* Emergency Controls */}
        <div className="space-y-2">
          {transferStatus?.isEmergencyStopped ? (
            <Button
              onClick={() => resumeTransfersMutation.mutate()}
              disabled={resumeTransfersMutation.isPending}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-medium"
              data-testid="button-resume-transfers"
            >
              <Play className="w-4 h-4 mr-2" />
              {resumeTransfersMutation.isPending ? "Resuming..." : "Resume Transfers"}
            </Button>
          ) : (
            <Button
              onClick={() => {
                if (confirm("Are you sure you want to perform an emergency stop? This will immediately halt all transfers.")) {
                  emergencyStopMutation.mutate();
                }
              }}
              disabled={emergencyStopMutation.isPending}
              variant="destructive"
              className="w-full bg-red-600 hover:bg-red-700 text-white font-medium"
              data-testid="button-emergency-stop"
            >
              <StopCircle className="w-4 h-4 mr-2" />
              {emergencyStopMutation.isPending ? "Stopping..." : "Emergency Stop"}
            </Button>
          )}
        </div>

        <Button
          onClick={handleClearKeys}
          disabled={clearKeysMutation.isPending}
          variant="destructive"
          className="w-full bg-yellow-600 hover:bg-yellow-700 text-black font-medium"
          data-testid="button-clear-keys"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          {clearKeysMutation.isPending ? "Clearing..." : "Clear All Stored Keys"}
        </Button>

        <div className="text-xs text-gray-400 space-y-1">
          <p>• Emergency stop immediately halts all transfers</p>
          <p>• Resume restarts transfers if auto-transfer is enabled</p>
          <p>• Private keys are encrypted before storage</p>
          <p>• Keys are only stored locally in your browser</p>
        </div>
      </CardContent>
    </Card>
  );
}
