import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Key, Copy, X, AlertTriangle } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface PrivateKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletId: string | null;
  walletName: string | null;
}

export default function PrivateKeyModal({ isOpen, onClose, walletId, walletName }: PrivateKeyModalProps) {
  const [showKey, setShowKey] = useState(false);
  const { toast } = useToast();

  const { data: privateKeyData } = useQuery({
    queryKey: ["/api/wallets", walletId, "private-key"],
    queryFn: async () => {
      if (!walletId) return null;
      const response = await apiRequest("POST", `/api/wallets/${walletId}/private-key`, {
        username: "default_user"
      });
      return response.json();
    },
    enabled: isOpen && !!walletId,
  });

  const handleCopyToClipboard = async () => {
    if (!privateKeyData?.privateKey) return;

    try {
      await navigator.clipboard.writeText(privateKeyData.privateKey);
      toast({
        title: "Copied",
        description: "Private key copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Could not copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleClose = () => {
    setShowKey(false);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="bg-gray-800 border-gray-700 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Key className="text-yellow-500 text-xl mr-3" />
            Private Key - {walletName}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClose}
              className="ml-auto text-gray-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </Button>
          </DialogTitle>
        </DialogHeader>

        <Alert className="bg-yellow-500 text-black border-yellow-600">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            <strong>Warning:</strong> Never share this private key. Anyone with access can control your wallet.
          </AlertDescription>
        </Alert>

        <div className="space-y-4">
          <div className="bg-gray-700 rounded-lg p-4">
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm text-gray-400">{walletName} Private Key:</span>
              <div className="flex space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowKey(!showKey)}
                  className="text-primary hover:text-blue-300 text-sm p-1"
                >
                  {showKey ? "Hide" : "Show"}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyToClipboard}
                  className="text-primary hover:text-blue-300 text-sm p-1"
                >
                  <Copy className="w-3 h-3 mr-1" />
                  Copy
                </Button>
              </div>
            </div>

            <div className="font-mono text-xs break-all bg-gray-900 p-2 rounded">
              {showKey && privateKeyData?.privateKey ? (
                privateKeyData.privateKey
              ) : (
                "••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••••"
              )}
            </div>
          </div>

          <Button
            onClick={handleClose}
            className="w-full bg-primary hover:bg-blue-600 text-white"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
