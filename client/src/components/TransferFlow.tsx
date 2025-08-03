import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Wallet, ArrowRight, Route } from "lucide-react";
import { useEffect, useState } from "react";

interface TransferConfig {
  lastTransferAt?: string;
  intervalSeconds?: string;
  isAutoTransferEnabled?: boolean;
  nextTransferDirection?: string;
}

interface TransferStatus {
  isTransferInProgress?: boolean;
  isEmergencyStopped?: boolean;
}

export default function TransferFlow() {
  const [countdown, setCountdown] = useState(0);

  const { data: config } = useQuery<TransferConfig>({
    queryKey: ["/api/transfer-config"],
    refetchInterval: 5000,
  });

  const { data: transferStatus } = useQuery<TransferStatus>({
    queryKey: ["/api/transfers/status"],
    refetchInterval: 1000,
  });

  useEffect(() => {
    if (config?.lastTransferAt && config?.intervalSeconds && config?.isAutoTransferEnabled) {
      const lastTransfer = new Date(config.lastTransferAt).getTime();
      const interval = parseInt(config.intervalSeconds) * 1000;
      const nextTransfer = lastTransfer + interval;
      
      const updateCountdown = () => {
        const now = Date.now();
        const remaining = Math.max(0, Math.ceil((nextTransfer - now) / 1000));
        setCountdown(remaining);
      };

      updateCountdown();
      const timer = setInterval(updateCountdown, 1000);
      
      return () => clearInterval(timer);
    } else if (config?.isAutoTransferEnabled && config?.intervalSeconds) {
      setCountdown(parseInt(config.intervalSeconds));
    }
  }, [config]);

  const isAtoB = config?.nextTransferDirection === "A_TO_B";

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardHeader>
        <CardTitle className="flex items-center text-white">
          <Route className="text-primary text-xl mr-3" />
          Transfer Flow
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-center space-x-4">
          <div className="text-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-2 ${
              isAtoB ? 'bg-primary' : 'bg-green-500'
            }`}>
              <Wallet className="text-xl text-white" />
            </div>
            <span className="text-xs text-gray-400">Wallet A</span>
          </div>
          
          <div className="flex-1 relative">
            <div className="h-0.5 bg-primary"></div>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-primary rounded-full p-1">
              <ArrowRight className="text-xs text-white" />
            </div>
          </div>
          
          <div className="text-center">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-2 ${
              !isAtoB ? 'bg-primary' : 'bg-green-500'
            }`}>
              <Wallet className="text-xl text-white" />
            </div>
            <span className="text-xs text-gray-400">Wallet B</span>
          </div>
        </div>
        
        <div className="text-center mt-4">
          <div className="text-xs text-gray-400 mb-1">
            Next direction: {isAtoB ? "A → B" : "B → A"}
          </div>
          {config?.isAutoTransferEnabled ? (
            <div>
              <span className="text-xs text-gray-400">Next transfer in: </span>
              <span className="text-sm font-medium text-primary">
                {transferStatus?.isTransferInProgress ? "Transferring..." : `${countdown}s`}
              </span>
            </div>
          ) : (
            <span className="text-xs text-yellow-500">Auto transfer disabled</span>
          )}
        </div>
        
        {transferStatus?.isEmergencyStopped && (
          <div className="text-center mt-2">
            <span className="text-xs text-red-400">🚨 Emergency Stop Active</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
