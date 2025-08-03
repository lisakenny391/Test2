import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, Plus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
// Removed username authentication

export default function WalletGeneration() {
  const [generatedKeys, setGeneratedKeys] = useState<{
    walletA: { privateKey: string };
    walletB: { privateKey: string };
  } | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const username = 'default_user'; // No authentication needed

  const generateMutation = useMutation({
    mutationFn: async () => {
      // No authentication needed - using default user
      const response = await apiRequest("POST", "/api/wallets/generate", { username });
      return response.json();
    },
    onSuccess: (data) => {
      setGeneratedKeys(data);
      queryClient.invalidateQueries({ queryKey: ["wallets", username] });
      toast({
        title: "Wallets Generated",
        description: "New wallet pair created successfully. Save your private keys!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Generation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Wallet className="text-primary text-xl mr-3" />
          Generate Wallets
        </CardTitle>
        <p className="text-gray-400 text-sm">Create a new pair of wallets for automated transfers</p>
      </CardHeader>
      <CardContent>
        <Button
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
          className="w-full bg-primary hover:bg-blue-600 text-white font-medium"
        >
          <Plus className="w-4 h-4 mr-2" />
          {generateMutation.isPending ? "Generating..." : "Generate New Wallet Pair"}
        </Button>

        {generatedKeys && (
          <div className="mt-4 space-y-3">
            <div className="bg-yellow-500 text-black p-3 rounded-lg text-sm">
              <strong>Save these private keys now!</strong> They will not be shown again.
            </div>
            
            <div className="bg-gray-700 rounded-lg p-3">
              <div className="text-sm font-medium text-green-400 mb-2">Wallet A Private Key:</div>
              <div className="text-xs font-mono break-all bg-gray-900 p-2 rounded">
                {generatedKeys.walletA.privateKey}
              </div>
            </div>

            <div className="bg-gray-700 rounded-lg p-3">
              <div className="text-sm font-medium text-green-400 mb-2">Wallet B Private Key:</div>
              <div className="text-xs font-mono break-all bg-gray-900 p-2 rounded">
                {generatedKeys.walletB.privateKey}
              </div>
            </div>

            <Button
              onClick={() => setGeneratedKeys(null)}
              variant="outline"
              className="w-full mt-3"
            >
              I've Saved My Keys
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
