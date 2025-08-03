import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Shield, Trash2 } from "lucide-react";
import { encryption } from "@/lib/encryption";
import { useToast } from "@/hooks/use-toast";

export default function SecuritySettings() {
  const [autoLock, setAutoLock] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("30");
  const { toast } = useToast();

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
          <Label className="text-gray-300 mb-2">Session Timeout (minutes)</Label>
          <Input
            type="number"
            value={sessionTimeout}
            onChange={(e) => setSessionTimeout(e.target.value)}
            min="5"
            max="120"
            className="bg-gray-700 border-gray-600 text-white text-sm"
          />
        </div>

        <Button
          onClick={handleClearKeys}
          disabled={clearKeysMutation.isPending}
          variant="destructive"
          className="w-full bg-yellow-600 hover:bg-yellow-700 text-black font-medium"
        >
          <Trash2 className="w-4 h-4 mr-2" />
          {clearKeysMutation.isPending ? "Clearing..." : "Clear All Stored Keys"}
        </Button>

        <div className="text-xs text-gray-400 space-y-1">
          <p>• Private keys are encrypted before storage</p>
          <p>• Keys are only stored locally in your browser</p>
          <p>• No keys are sent to external servers</p>
        </div>
      </CardContent>
    </Card>
  );
}
