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

  private connectionPool: Map<string, ethers.JsonRpcProvider> = new Map();
  private balanceCache: Map<string, { balance: string; timestamp: number }> = new Map();
  private readonly CACHE_DURATION = 500; // 0.5 seconds for ultra-fast performance
  private readonly ULTRA_FAST_TIMEOUT = 2000; // 2 seconds timeout

  constructor() {
    this.provider = this.createProvider();
    this.startPerformanceOptimizations();
  }

  private createProvider(): ethers.JsonRpcProvider {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    const rpcUrl = network.rpcUrls[this.currentRpcIndex];
    const poolKey = `${this.currentNetwork}-${rpcUrl}`;
    
    // Use connection pool for ultra-fast performance
    if (this.connectionPool.has(poolKey)) {
      return this.connectionPool.get(poolKey)!;
    }
    
    // Create ultra-optimized provider with advanced configurations
    const provider = new ethers.JsonRpcProvider(rpcUrl, network.chainId, {
      polling: false, // Disable polling for maximum performance
      batchMaxCount: 20, // Increased batch size for concurrent operations
      batchMaxSize: 2048 * 1024, // 2MB batch size for bulk operations
      batchStallTime: 5, // 5ms stall time for faster batching
    });
    
    // Set ultra-fast timeout for sub-0.5 second responses
    try {
      provider._getConnection().timeout = this.ULTRA_FAST_TIMEOUT;
    } catch (error) {
      console.warn("Could not set provider timeout:", error);
    }
    
    // Add to connection pool for reuse
    this.connectionPool.set(poolKey, provider);
    
    return provider;
  }

  private startPerformanceOptimizations(): void {
    // Clean cache every 30 seconds to prevent memory leaks
    setInterval(() => {
      const now = Date.now();
      const cacheEntries = Array.from(this.balanceCache.entries());
      for (const [key, cache] of cacheEntries) {
        if (now - cache.timestamp > this.CACHE_DURATION * 10) {
          this.balanceCache.delete(key);
        }
      }
    }, 30000);
  }

  private async tryNextRpc(): Promise<void> {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    this.currentRpcIndex = (this.currentRpcIndex + 1) % network.rpcUrls.length;
    this.provider = this.createProvider();
  }

  // Ultra-fast balance fetching with intelligent caching
  async getBalance(address: string): Promise<string> {
    const cacheKey = `${address}-${this.currentNetwork}`;
    const cached = this.balanceCache.get(cacheKey);
    const now = Date.now();
    
    // Return cached result for ultra-fast performance
    if (cached && (now - cached.timestamp) < this.CACHE_DURATION) {
      return cached.balance;
    }
    
    try {
      const balance = await Promise.race([
        this.provider.getBalance(address),
        new Promise<bigint>((_, reject) => 
          setTimeout(() => reject(new Error('Balance timeout')), this.ULTRA_FAST_TIMEOUT)
        )
      ]);
      
      const formattedBalance = ethers.formatEther(balance);
      
      // Cache for ultra-fast subsequent calls
      this.balanceCache.set(cacheKey, {
        balance: formattedBalance,
        timestamp: now
      });
      
      return formattedBalance;
    } catch (error) {
      console.error(`Balance fetch error for ${address}:`, error);
      
      // Fallback to RPC rotation
      await this.tryNextRpc();
      
      // Return cached value if available during errors
      if (cached) {
        return cached.balance;
      }
      
      return "0";
    }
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
