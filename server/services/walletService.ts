import { ethers } from "ethers";
import CryptoJS from "crypto-js";

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "default-encryption-key-change-this";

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

export class WalletService {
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
    provider._getConnection().timeout = 10000;
    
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
      // Clear cache when switching networks for accuracy
      this.clearBalanceCache();
    }
  }

  getCurrentNetwork(): NetworkConfig {
    return SUPPORTED_NETWORKS[this.currentNetwork];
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

  generateWallet(): { address: string; privateKey: string } {
    const wallet = ethers.Wallet.createRandom();
    return {
      address: wallet.address,
      privateKey: wallet.privateKey,
    };
  }

  encryptPrivateKey(privateKey: string): string {
    return CryptoJS.AES.encrypt(privateKey, ENCRYPTION_KEY).toString();
  }

  decryptPrivateKey(encryptedPrivateKey: string): string {
    const bytes = CryptoJS.AES.decrypt(encryptedPrivateKey, ENCRYPTION_KEY);
    return bytes.toString(CryptoJS.enc.Utf8);
  }

  private balanceCache = new Map<string, { balance: string; timestamp: number }>();
  private readonly CACHE_DURATION = 1200; // 1.2 seconds cache for maximum freshness with ultra-fast responses
  private cacheCleanupTimer?: NodeJS.Timeout;

  async getBalance(address: string): Promise<string> {
    try {
      // Check cache first for ultra-fast response
      const cacheKey = `${address}-${this.currentNetwork}`;
      const cached = this.balanceCache.get(cacheKey);
      const now = Date.now();
      
      if (cached && (now - cached.timestamp) < this.CACHE_DURATION) {
        return cached.balance;
      }

      console.log(`Getting balance for ${address} on ${this.currentNetwork} network...`);
      const balance = await this.provider.getBalance(address);
      const formattedBalance = ethers.formatEther(balance);
      console.log(`Raw balance: ${balance.toString()}, Formatted: ${formattedBalance}`);
      
      // Cache the result for ultra-fast subsequent calls
      this.balanceCache.set(cacheKey, { balance: formattedBalance, timestamp: now });
      
      // Auto-cleanup old cache entries for memory efficiency
      this.scheduleCleanup();
      
      return formattedBalance;
    } catch (error) {
      console.error(`Error getting balance for ${address}:`, error);
      
      // Return cached value if available during errors for better UX
      const cacheKey = `${address}-${this.currentNetwork}`;
      const cached = this.balanceCache.get(cacheKey);
      if (cached) {
        console.log(`Using cached balance during error: ${cached.balance}`);
        return cached.balance;
      }
      
      return "0";
    }
  }

  async sendTransaction(
    fromPrivateKey: string,
    toAddress: string,
    amount: string
  ): Promise<{ success: boolean; hash?: string; error?: string; gasUsed?: string }> {
    try {
      const wallet = new ethers.Wallet(fromPrivateKey, this.provider);
      const amountWei = ethers.parseEther(amount);

      // Check balance first
      const balance = await this.provider.getBalance(wallet.address);
      if (balance < amountWei) {
        return {
          success: false,
          error: "Insufficient balance",
        };
      }

      const tx = await wallet.sendTransaction({
        to: toAddress,
        value: amountWei,
        gasLimit: 21000, // Standard ETH transfer gas limit
      });

      // Wait for transaction confirmation with timeout
      const receipt = await Promise.race([
        tx.wait(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Transaction confirmation timeout after 60 seconds')), 60000)
        )
      ]) as any;
      
      return {
        success: true,
        hash: tx.hash,
        gasUsed: receipt?.gasUsed?.toString(),
      };
    } catch (error: any) {
      console.error("Transaction error:", error);
      return {
        success: false,
        error: error.message || "Transaction failed",
      };
    }
  }

  validateAddress(address: string): boolean {
    try {
      return ethers.isAddress(address);
    } catch {
      return false;
    }
  }

  validatePrivateKey(privateKey: string): boolean {
    try {
      // Check basic format first
      if (!privateKey || typeof privateKey !== 'string') {
        return false;
      }
      
      // Remove '0x' prefix if present
      const cleanKey = privateKey.startsWith('0x') ? privateKey.slice(2) : privateKey;
      
      // Check length (64 hex characters = 32 bytes)
      if (cleanKey.length !== 64) {
        return false;
      }
      
      // Check if it's valid hex
      if (!/^[0-9a-fA-F]+$/.test(cleanKey)) {
        return false;
      }
      
      // Try to create wallet to ensure it's a valid private key
      new ethers.Wallet('0x' + cleanKey);
      return true;
    } catch {
      return false;
    }
  }

  private scheduleCleanup(): void {
    if (this.cacheCleanupTimer) return;
    
    this.cacheCleanupTimer = setTimeout(() => {
      const now = Date.now();
      const keysToDelete: string[] = [];
      
      this.balanceCache.forEach((entry, key) => {
        if ((now - entry.timestamp) > this.CACHE_DURATION * 2) {
          keysToDelete.push(key);
        }
      });
      
      keysToDelete.forEach(key => this.balanceCache.delete(key));
      this.cacheCleanupTimer = undefined;
    }, this.CACHE_DURATION * 3);
  }

  // Method to clear cache when switching networks for accuracy
  clearBalanceCache(): void {
    this.balanceCache.clear();
    if (this.cacheCleanupTimer) {
      clearTimeout(this.cacheCleanupTimer);
      this.cacheCleanupTimer = undefined;
    }
  }
}

export const walletService = new WalletService();
