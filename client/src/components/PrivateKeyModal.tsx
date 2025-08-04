import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Key, Copy, X, AlertTriangle, Shield, Eye, EyeOff } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { encryption } from "@/lib/encryption";

interface PrivateKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletId: string | null;
  walletName: string | null;
}

export default function PrivateKeyModal({ isOpen, onClose, walletId, walletName }: PrivateKeyModalProps) {
  const [showKey, setShowKey] = useState(false);
  const [autoHideTimer, setAutoHideTimer] = useState<NodeJS.Timeout | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);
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
        title: "Ultra-Secure Copy Completed",
        description: "Private key copied to clipboard. It will be cleared automatically in 30 seconds.",
      });
      
      // Auto-clear clipboard after 30 seconds for security
      setTimeout(() => {
        navigator.clipboard.writeText('').catch(() => {});
      }, 30000);
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Could not copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const handleShowKey = () => {
    const newShowState = !showKey;
    setShowKey(newShowState);
    
    if (newShowState) {
      // Auto-hide after 30 seconds for security
      if (autoHideTimer) clearTimeout(autoHideTimer);
      setTimeLeft(30);
      
      const timer = setTimeout(() => {
        setShowKey(false);
        setTimeLeft(0);
        toast({
          title: "Security Notice",
          description: "Private key automatically hidden for security.",
        });
      }, 30000);
      
      setAutoHideTimer(timer);
      
      // Update countdown every second
      const countdownInterval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(countdownInterval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (autoHideTimer) clearTimeout(autoHideTimer);
      setTimeLeft(0);
    }
  };

  const handleClose = () => {
    if (autoHideTimer) clearTimeout(autoHideTimer);
    setShowKey(false);
    setTimeLeft(0);
    onClose();
  };

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (autoHideTimer) clearTimeout(autoHideTimer);
    };
  }, [autoHideTimer]);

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

        <Alert className="bg-red-600 text-white border-red-700">
          <Shield className="h-4 w-4" />
          <AlertDescription>
            <strong>ULTRA-SECURE WARNING:</strong> This private key uses military-grade encryption. Never share it. Auto-hide in {timeLeft > 0 ? `${timeLeft}s` : 'inactive'}.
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
                  onClick={handleShowKey}
                  className="text-primary hover:text-blue-300 text-sm p-1 flex items-center"
                >
                  {showKey ? <EyeOff className="w-3 h-3 mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                  {showKey ? `Hide (${timeLeft}s)` : "Show"}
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
