import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import WalletGeneration from "@/components/WalletGeneration";
import PrivateKeyImport from "@/components/PrivateKeyImport";
import TransferConfiguration from "@/components/TransferConfiguration";
import WalletStatus from "@/components/WalletStatus";
import TransferFlow from "@/components/TransferFlow";
import QuickActions from "@/components/QuickActions";
import TransactionHistory from "@/components/TransactionHistory";
import SystemLogs from "@/components/SystemLogs";
import SecuritySettings from "@/components/SecuritySettings";
import TransferExplanation from "@/components/TransferExplanation";
import PrivateKeyModal from "@/components/PrivateKeyModal";
import NetworkSwitcher from "@/components/NetworkSwitcher";
import UserMenu from "@/components/UserMenu";
import RemainingTransactionsDisplay from "@/components/RemainingTransactionsDisplay";
import ExternalWalletTransfer from "@/components/ExternalWalletTransfer";
import InternalNotificationSystem from "@/components/InternalNotificationSystem";
import ConcurrentTransferMonitor from "@/components/ConcurrentTransferMonitor";
import EnhancedTransactionNotification from "@/components/EnhancedTransactionNotification";
import ExternalTransactionHistory from "@/components/ExternalTransactionHistory";
import { web3Service } from "@/lib/web3";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowLeftRight, Wifi, MessageCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useUsername } from "@/hooks/useUsername";
import { Link } from "wouter";

export default function Dashboard() {
  const { toast } = useToast();
  const { username } = useUsername();
  const [privateKeyModal, setPrivateKeyModal] = useState<{
    isOpen: boolean;
    walletId: string | null;
    walletName: string | null;
  }>({
    isOpen: false,
    walletId: null,
    walletName: null,
  });
  
  // Enhanced notification system
  const [notifications, setNotifications] = useState<any[]>([]);

  const handleShowPrivateKey = (walletId: string, walletName: string) => {
    setPrivateKeyModal({
      isOpen: true,
      walletId,
      walletName,
    });
  };

  const handleCloseModal = () => {
    setPrivateKeyModal({
      isOpen: false,
      walletId: null,
      walletName: null,
    });
  };

  const { data: connectionStatus } = useQuery({
    queryKey: ["/api/connection-status"],
    queryFn: async () => {
      const isConnected = await web3Service.isConnected();
      return { connected: isConnected };
    },
    refetchInterval: 30000,
  });

  const { data: wallets } = useQuery({
    queryKey: ["wallets", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/wallets/${username}`);
      return response.json();
    },
    refetchInterval: 2000,
    staleTime: 1000,
  });

  const { data: config } = useQuery({
    queryKey: ["transfer-config", username],
    queryFn: async () => {
      const response = await apiRequest("GET", `/api/transfer-config/${username}`);
      return response.json();
    },
    staleTime: 5000,
  });

  const { data: transferStatus } = useQuery({
    queryKey: ["/api/transfers/status"],
    refetchInterval: 1000, // Ultra-fast 1 second refresh for status updates
    staleTime: 500, // Consider data stale after 0.5 seconds
  });

  const handleEmergencyStop = async () => {
    try {
      if (!username) throw new Error("Username required");
      await apiRequest("POST", "/api/transfers/emergency-stop", { username });
      toast({
        title: "Emergency Stop Activated",
        description: "All automated transfers have been halted.",
        variant: "destructive",
      });
    } catch (error: any) {
      toast({
        title: "Emergency Stop Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="bg-gray-900 text-white min-h-screen">
      {/* Header */}
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <ArrowLeftRight className="text-primary text-2xl mr-3" />
              <div>
                <h1 className="text-xl font-bold">Multi-Chain Auto Transfer</h1>
                <p className="text-xs text-gray-400">Monad & Somnia Testnet Support</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  connectionStatus?.connected ? 'bg-green-500 animate-pulse' : 'bg-red-500'
                }`}></div>
                <div className="text-sm text-gray-300">
                  <div className="flex items-center space-x-1">
                    <span className="text-lg">{web3Service.getCurrentNetwork().logo}</span>
                    <span className="font-semibold text-primary">{web3Service.getCurrentNetwork().name}</span>
                    <span className="text-xs text-gray-400">
                      (ChainID: {web3Service.getChainInfo().chainId})
                    </span>
                  </div>
                  <span className="text-xs">
                    {connectionStatus?.connected ? 'Connected' : 'Disconnected'}
                  </span>
                </div>
              </div>
              <Link href="/telegram">
                <Button variant="outline" size="sm" className="text-gray-300 border-gray-600 hover:bg-gray-700">
                  <MessageCircle className="w-4 h-4 mr-2" />
                  Telegram
                </Button>
              </Link>
              <Button
                variant="destructive"
                onClick={handleEmergencyStop}
                className="bg-red-600 hover:bg-red-700"
              >
                <AlertCircle className="w-4 h-4 mr-2" />
                Emergency Stop
              </Button>
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Dynamic Network Info Banner */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-sm">
          <div className="flex items-center space-x-4">
            <span className="bg-white text-gray-800 px-2 py-1 rounded font-medium">
              {web3Service.getCurrentNetwork().testnet ? 'TESTNET' : 'MAINNET'}
            </span>
            <span className="flex items-center space-x-1">
              <span className="text-lg">{web3Service.getCurrentNetwork().logo}</span>
              <span>{web3Service.getCurrentNetwork().name}</span>
            </span>
            <span>Chain ID: {web3Service.getChainInfo().chainId}</span>
            <span>Currency: {web3Service.getChainInfo().currency}</span>
            <span className="hidden md:inline">RPC: {web3Service.getCurrentRpcUrl().split('//')[1]?.split('/')[0]}</span>
          </div>
          <button 
            onClick={() => window.open(web3Service.getChainInfo().explorerUrl, '_blank')}
            className="hover:underline flex items-center space-x-1"
          >
            <span>View Explorer</span>
            <span>→</span>
          </button>
        </div>
      </div>

      {/* Security Warning Banner */}
      <div className="bg-yellow-500 text-black p-3">
        <div className="max-w-7xl mx-auto flex items-center">
          <AlertCircle className="text-lg mr-3" />
          <div className="text-sm">
            <strong>Security Warning:</strong> Never share your private keys. This application stores keys locally with encryption. Always backup your keys securely.
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Left Column - Network & Wallet Management */}
          <div className="lg:col-span-1 space-y-6">
            <NetworkSwitcher onNetworkChange={(network) => {
              toast({
                title: "Network Switched",
                description: `Switched to ${network === 'monad' ? 'Monad' : 'Somnia'} testnet`,
              });
            }} />
            <WalletGeneration />
            <PrivateKeyImport />
            <TransferConfiguration />
          </div>

          {/* Center Column - Wallet Status */}
          <div className="lg:col-span-1 space-y-6">
            <WalletStatus onShowPrivateKey={handleShowPrivateKey} />
            <RemainingTransactionsDisplay
              walletA={wallets?.find((w: any) => w.name === "Wallet A")}
              walletB={wallets?.find((w: any) => w.name === "Wallet B")}
              config={config}
            />
            <TransferExplanation />
            <TransferFlow />
            <QuickActions />
          </div>

          {/* Right Column - Transaction History & Logs */}
          <div className="lg:col-span-1 space-y-6">
            <ConcurrentTransferMonitor />
            <InternalNotificationSystem />
            <TransactionHistory />
            <SystemLogs />
            <SecuritySettings />
          </div>
        </div>

        {/* External Wallet Transfer - Always visible */}
        <div className="mt-8">
          <ExternalWalletTransfer 
            wallets={wallets || []} 
            config={config} 
          />
        </div>
        
        {/* External Transaction History - Full width dedicated section */}
        <div className="mt-8">
          <ExternalTransactionHistory />
        </div>
      </div>

      <PrivateKeyModal 
        isOpen={privateKeyModal.isOpen}
        onClose={handleCloseModal}
        walletId={privateKeyModal.walletId}
        walletName={privateKeyModal.walletName}
      />
    </div>
  );
}
