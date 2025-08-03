import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { ChevronDown, ExternalLink, Wifi } from "lucide-react";
import { web3Service, type NetworkConfig } from "@/lib/web3";
import { useQuery } from "@tanstack/react-query";

interface NetworkSwitcherProps {
  onNetworkChange?: (networkKey: string) => void;
}

export default function NetworkSwitcher({ onNetworkChange }: NetworkSwitcherProps) {
  const [selectedNetwork, setSelectedNetwork] = useState<string>('monad');
  const [isNetworkSwitching, setIsNetworkSwitching] = useState(false);
  
  const { data: connectionStatus } = useQuery({
    queryKey: ['/api/blockchain/status'],
    refetchInterval: 3000,
  });

  const networks = web3Service.getAllNetworks();
  const currentNetwork = web3Service.getCurrentNetwork();

  const handleNetworkChange = async (networkKey: string) => {
    if (isNetworkSwitching) return; // Prevent multiple simultaneous switches
    
    try {
      setIsNetworkSwitching(true);
      setSelectedNetwork(networkKey);
      
      // Switch client-side network first
      web3Service.switchNetwork(networkKey);
      
      // Then switch server network to keep them in sync
      const response = await fetch('/api/network/switch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ network: networkKey }),
      });
      
      if (response.ok) {
        console.log(`Successfully switched both client and server to ${networkKey} network`);
        
        // Invalidate queries to refresh data without page reload
        const { queryClient } = await import('@/lib/queryClient');
        queryClient.invalidateQueries({ queryKey: ['wallets'] });
        queryClient.invalidateQueries({ queryKey: ['/api/blockchain/status'] });
        queryClient.invalidateQueries({ queryKey: ['transfer-config'] });
        
        // Force balance refresh after network switch
        try {
          await fetch('/api/wallets/refresh-balances', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'default_user' }),
          });
        } catch (error) {
          console.error('Failed to refresh balances:', error);
        }
        
        onNetworkChange?.(networkKey);
      } else {
        console.error('Failed to switch server network');
        // Revert client network if server switch failed
        const currentNetworkKey = networkKey === 'monad' ? 'somnia' : 'monad';
        web3Service.switchNetwork(currentNetworkKey);
        setSelectedNetwork(currentNetworkKey);
      }
    } catch (error) {
      console.error('Network switch failed:', error);
    } finally {
      setIsNetworkSwitching(false);
    }
  };

  const getNetworkFromKey = (key: string): NetworkConfig => {
    return networks.find(n => 
      n.name.toLowerCase().includes(key) || 
      n.chainId.toString() === key
    ) || networks[0];
  };

  return (
    <Card className="bg-gray-800 border-gray-700">
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Active Network</h3>
          <div className={`flex items-center space-x-2 ${
            (connectionStatus as any)?.connected ? 'text-green-400' : 'text-red-400'
          }`}>
            <Wifi className="w-4 h-4" />
            <span className="text-sm">
              {(connectionStatus as any)?.connected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="outline" 
              disabled={isNetworkSwitching}
              className="w-full justify-between bg-gray-700 border-gray-600 hover:bg-gray-600 disabled:opacity-50"
            >
              <div className="flex items-center space-x-3">
                <span className="text-xl">{currentNetwork.logo}</span>
                <div className="text-left">
                  <div className="font-medium">{currentNetwork.name}</div>
                  <div className="text-xs text-gray-400">
                    Chain ID: {currentNetwork.chainId} • {currentNetwork.currency}
                  </div>
                </div>
              </div>
              <ChevronDown className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          
          <DropdownMenuContent className="w-80 bg-gray-800 border-gray-600">
            {networks.map((network, index) => {
              const networkKey = index === 0 ? 'monad' : 'somnia';
              const isSelected = currentNetwork.chainId === network.chainId;
              
              return (
                <DropdownMenuItem 
                  key={network.chainId}
                  onClick={() => handleNetworkChange(networkKey)}
                  className={`p-3 cursor-pointer hover:bg-gray-700 ${
                    isSelected ? 'bg-gray-700' : ''
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center space-x-3">
                      <span className="text-xl">{network.logo}</span>
                      <div>
                        <div className="font-medium flex items-center space-x-2">
                          <span>{network.name}</span>
                          {network.testnet && (
                            <Badge variant="secondary" className="text-xs">
                              TESTNET
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-gray-400">
                          Chain ID: {network.chainId} • Currency: {network.currency}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    )}
                  </div>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Current Network Details */}
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">RPC Endpoint:</span>
            <span className="font-mono text-xs text-right max-w-48 truncate">
              {web3Service.getCurrentRpcUrl()}
            </span>
          </div>
          
          <div className="flex justify-between items-center">
            <span className="text-gray-400">Explorer:</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => window.open(currentNetwork.explorerUrl, '_blank')}
              className="text-primary hover:text-blue-300 p-1 h-auto"
            >
              <span className="text-xs mr-1">View Explorer</span>
              <ExternalLink className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}