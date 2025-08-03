import { ethers } from "ethers";

export interface NetworkConfig {
  name: string;
  chainId: number;
  currency: string;
  rpcUrls: string[];
  explorerUrl: string;
  logo: string;
  testnet: boolean;
}

export const SUPPORTED_NETWORKS: Record<string, NetworkConfig> = {
  monad: {
    name: "Monad Testnet",
    chainId: 10143,
    currency: "MON",
    rpcUrls: [
      "https://testnet-rpc.monad.xyz",
      "https://rpc.ankr.com/monad_testnet", 
      "https://monad-testnet.drpc.org"
    ],
    explorerUrl: "https://testnet.monadexplorer.com",
    logo: "🔷",
    testnet: true
  },
  somnia: {
    name: "Somnia Testnet",
    chainId: 50312,
    currency: "STT",
    rpcUrls: [
      "https://dream-rpc.somnia.network",
      "https://rpc.ankr.com/somnia_testnet/6e3fd81558cf77b928b06b38e9409b4677b637118114e83364486294d5ff4811"
    ],
    explorerUrl: "https://shannon-explorer.somnia.network",
    logo: "🌟", 
    testnet: true
  }
};

export class Web3Service {
  private provider: ethers.JsonRpcProvider;
  private currentNetwork: string = 'monad';
  private currentRpcIndex = 0;

  constructor() {
    this.provider = this.createProvider();
  }

  private createProvider(): ethers.JsonRpcProvider {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    const rpcUrl = network.rpcUrls[this.currentRpcIndex];
    
    // Create provider with timeout configurations to prevent hanging connections
    const provider = new ethers.JsonRpcProvider(rpcUrl, network.chainId, {
      polling: false, // Disable polling for better performance
    });
    
    // Set custom timeout for provider calls (10 seconds)
    try {
      provider._getConnection().timeout = 10000;
    } catch (error) {
      // Fallback for different ethers versions
      console.warn("Could not set provider timeout:", error);
    }
    
    return provider;
  }

  private async tryNextRpc(): Promise<void> {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    this.currentRpcIndex = (this.currentRpcIndex + 1) % network.rpcUrls.length;
    this.provider = this.createProvider();
  }

  switchNetwork(networkKey: string): void {
    if (SUPPORTED_NETWORKS[networkKey]) {
      this.currentNetwork = networkKey;
      this.currentRpcIndex = 0;
      this.provider = this.createProvider();
    }
  }

  getCurrentNetwork(): NetworkConfig {
    return SUPPORTED_NETWORKS[this.currentNetwork];
  }

  getAllNetworks(): NetworkConfig[] {
    return Object.values(SUPPORTED_NETWORKS);
  }

  async isConnected(): Promise<boolean> {
    const currentNetwork = SUPPORTED_NETWORKS[this.currentNetwork];
    let attempts = 0;
    const maxAttempts = currentNetwork.rpcUrls.length;
    
    while (attempts < maxAttempts) {
      try {
        const network = await this.provider.getNetwork();
        if (network.chainId === BigInt(currentNetwork.chainId)) {
          return true;
        }
      } catch (error) {
        console.error(`RPC attempt ${attempts + 1} failed:`, error);
        if (attempts < maxAttempts - 1) {
          await this.tryNextRpc();
        }
      }
      attempts++;
    }
    
    return false;
  }

  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.provider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      console.error("Error getting balance:", error);
      return "0";
    }
  }

  async getTransactionReceipt(hash: string) {
    try {
      return await this.provider.getTransactionReceipt(hash);
    } catch (error) {
      console.error("Error getting transaction receipt:", error);
      return null;
    }
  }

  formatAddress(address: string): string {
    if (!address || address.length < 10) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  }

  validateAddress(address: string): boolean {
    return ethers.isAddress(address);
  }

  formatAmount(amount: string | number): string {
    return parseFloat(amount.toString()).toFixed(3);
  }

  getExplorerUrl(type: 'tx' | 'address', value: string): string {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    switch (type) {
      case 'tx':
        return `${network.explorerUrl}/tx/${value}`;
      case 'address':
        return `${network.explorerUrl}/address/${value}`;
      default:
        return network.explorerUrl;
    }
  }

  openInExplorer(type: 'tx' | 'address', value: string): void {
    const url = this.getExplorerUrl(type, value);
    window.open(url, '_blank');
  }

  getCurrentRpcUrl(): string {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    return network.rpcUrls[this.currentRpcIndex];
  }

  getChainInfo(): { chainId: number; currency: string; explorerUrl: string } {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    return {
      chainId: network.chainId,
      currency: network.currency,
      explorerUrl: network.explorerUrl
    };
  }
}

export const web3Service = new Web3Service();
