import { ethers } from "ethers";
import CryptoJS from "crypto-js";

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "ultra-secure-monad-somnia-private-key-encryption-2024-v2";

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
    explorerUrl: "https://explorer.monad.xyz",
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
    explorerUrl: "https://explorer.somnia.network",
    logo: "🌟", 
    testnet: true
  }
};

export class WalletService {
  private provider!: ethers.JsonRpcProvider;
  private currentNetwork: string = 'monad';
  private currentRpcIndex = 0;
  private connectionPool: Map<string, ethers.JsonRpcProvider> = new Map();
  private failedRpcUrls: Set<string> = new Set();
  private rpcHealthCheck: Map<string, { isHealthy: boolean; lastCheck: number }> = new Map();
  private readonly HEALTH_CHECK_INTERVAL = 30000; // 30 seconds
  private readonly ULTRA_FAST_TIMEOUT = 3000; // 3 seconds for ultra-fast responses

  constructor() {
    this.initializeProvider();
  }

  private async initializeProvider() {
    try {
      this.provider = await this.createProviderSafely();
      this.startHealthMonitoring();
    } catch (error) {
      console.error("Provider initialization failed, will retry on next operation:", error);
      // Set a fallback provider that will be recreated on first use
      this.provider = null as any;
    }
  }

  private async createProviderSafely(): Promise<ethers.JsonRpcProvider> {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    const rpcUrl = this.getBestRpcUrl(network);
    const poolKey = `${this.currentNetwork}-${rpcUrl}`;
    
    // Use connection pool for better performance
    if (this.connectionPool.has(poolKey)) {
      return this.connectionPool.get(poolKey)!;
    }
    
    // Create optimized provider with ultra-fast configurations
    const provider = new ethers.JsonRpcProvider(rpcUrl, {
      chainId: network.chainId,
      name: network.name
    }, {
      polling: false, // Disable polling for maximum performance
      batchMaxCount: 10, // Enable batching for multiple requests
      batchMaxSize: 1024 * 1024, // 1MB batch size
      batchStallTime: 10, // 10ms stall time for batching
    });
    
    // Set ultra-fast timeout for sub-0.5 second responses
    try {
      provider._getConnection().timeout = this.ULTRA_FAST_TIMEOUT;
    } catch (error) {
      console.warn("Could not set provider timeout:", error);
    }
    
    // Skip network detection test to avoid connection flooding
    // The provider will be tested during actual operations
    console.log(`Provider created for ${network.name} using ${rpcUrl}`);
    
    // Add to connection pool
    this.connectionPool.set(poolKey, provider);
    
    return provider;
  }

  private getBestRpcUrl(network: NetworkConfig): string {
    // Filter out failed URLs and prioritize healthy ones
    const healthyUrls = network.rpcUrls.filter(url => {
      const health = this.rpcHealthCheck.get(url);
      return !this.failedRpcUrls.has(url) && (!health || health.isHealthy);
    });
    
    if (healthyUrls.length === 0) {
      // Reset if all URLs are marked as failed
      this.failedRpcUrls.clear();
      return network.rpcUrls[0];
    }
    
    // Round-robin through healthy URLs
    const urlIndex = this.currentRpcIndex % healthyUrls.length;
    return healthyUrls[urlIndex];
  }

  private async startHealthMonitoring(): Promise<void> {
    // Temporarily disable health monitoring to reduce RPC errors
    // This can be re-enabled once we have proper testnet RPC endpoints
    console.log("Health monitoring disabled - using fallback RPC management");
    return;
    
    /* 
    setInterval(async () => {
      for (const network of Object.values(SUPPORTED_NETWORKS)) {
        for (const rpcUrl of network.rpcUrls) {
          this.checkRpcHealth(rpcUrl, network.chainId);
        }
      }
    }, this.HEALTH_CHECK_INTERVAL);
    */
  }

  private async checkRpcHealth(rpcUrl: string, chainId: number): Promise<void> {
    try {
      const tempProvider = new ethers.JsonRpcProvider(rpcUrl, chainId);
      tempProvider._getConnection().timeout = 2000; // 2 second timeout for health check
      
      const start = Date.now();
      await tempProvider.getBlockNumber();
      const responseTime = Date.now() - start;
      
      this.rpcHealthCheck.set(rpcUrl, {
        isHealthy: responseTime < 5000, // Consider healthy if response < 5 seconds
        lastCheck: Date.now()
      });
      
      // Remove from failed set if now healthy
      if (responseTime < 5000) {
        this.failedRpcUrls.delete(rpcUrl);
      }
    } catch (error) {
      this.rpcHealthCheck.set(rpcUrl, {
        isHealthy: false,
        lastCheck: Date.now()
      });
      this.failedRpcUrls.add(rpcUrl);
    }
  }

  private async tryNextRpc(): Promise<void> {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    const currentUrl = network.rpcUrls[this.currentRpcIndex];
    
    // Mark current RPC as failed
    this.failedRpcUrls.add(currentUrl);
    
    // Move to next RPC
    this.currentRpcIndex = (this.currentRpcIndex + 1) % network.rpcUrls.length;
    
    // Remove from connection pool
    const poolKey = `${this.currentNetwork}-${currentUrl}`;
    this.connectionPool.delete(poolKey);
    
    try {
      // Create new provider
      this.provider = await this.createProviderSafely();
    } catch (error) {
      console.error("Failed to create new provider in tryNextRpc:", error);
      // Continue with existing provider if new creation fails
    }
  }

  async switchNetwork(networkKey: string): Promise<void> {
    if (SUPPORTED_NETWORKS[networkKey]) {
      this.currentNetwork = networkKey;
      this.currentRpcIndex = 0;
      this.provider = await this.createProviderSafely();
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
    try {
      const wallet = ethers.Wallet.createRandom();
      return {
        address: wallet.address,
        privateKey: wallet.privateKey,
      };
    } catch (error) {
      console.error("Error generating wallet:", error);
      throw new Error("Failed to generate wallet");
    }
  }

  encryptPrivateKey(privateKey: string): string {
    try {
      // Simplified but secure encryption using AES with a strong key
      const encrypted = CryptoJS.AES.encrypt(privateKey, ENCRYPTION_KEY);
      return encrypted.toString();
    } catch (error) {
      console.error("Encryption error:", error);
      throw new Error("Failed to encrypt private key");
    }
  }

  decryptPrivateKey(encryptedPrivateKey: string): string {
    try {
      const decrypted = CryptoJS.AES.decrypt(encryptedPrivateKey, ENCRYPTION_KEY);
      const result = decrypted.toString(CryptoJS.enc.Utf8);
      
      if (!result) {
        throw new Error("Decryption returned empty result");
      }
      
      return result;
    } catch (error) {
      console.error("Failed to decrypt private key:", error);
      throw new Error("Private key decryption failed");
    }
  }

  private balanceCache = new Map<string, { balance: string; timestamp: number; lastBlockNumber?: number }>();
  private readonly CACHE_DURATION = 800; // 0.8 seconds cache for ultra-fast responses
  private cacheCleanupTimer?: NodeJS.Timeout;
  private batchRequests = new Map<string, Promise<string>>();

  async getBalance(address: string): Promise<string> {
    const cacheKey = `${address}-${this.currentNetwork}`;
    
    // Check if request is already in progress to avoid duplicate calls
    if (this.batchRequests.has(cacheKey)) {
      return this.batchRequests.get(cacheKey)!;
    }
    
    try {
      // Check cache first for ultra-fast response (sub-0.1 second)
      const cached = this.balanceCache.get(cacheKey);
      const now = Date.now();
      
      if (cached && (now - cached.timestamp) < this.CACHE_DURATION) {
        return cached.balance;
      }

      // Create batched request promise
      const balancePromise = this.fetchBalanceWithRetry(address);
      this.batchRequests.set(cacheKey, balancePromise);
      
      const formattedBalance = await balancePromise;
      
      // Cache the result for ultra-fast subsequent calls
      this.balanceCache.set(cacheKey, { 
        balance: formattedBalance, 
        timestamp: now,
        lastBlockNumber: await this.provider.getBlockNumber().catch(() => 0)
      });
      
      // Remove from batch requests
      this.batchRequests.delete(cacheKey);
      
      // Auto-cleanup old cache entries for memory efficiency
      this.scheduleCleanup();
      
      return formattedBalance;
    } catch (error) {
      console.error(`Error getting balance for ${address}:`, error);
      
      // Remove from batch requests on error
      this.batchRequests.delete(cacheKey);
      
      // Return cached value if available during errors for better UX
      const cached = this.balanceCache.get(cacheKey);
      if (cached) {
        console.log(`Using cached balance during error: ${cached.balance}`);
        return cached.balance;
      }
      
      return "0";
    }
  }

  private async fetchBalanceWithRetry(address: string, maxRetries: number = 3): Promise<string> {
    const network = SUPPORTED_NETWORKS[this.currentNetwork];
    let lastError: any;
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        // Use circuit breaker pattern for failed providers
        const balance = await Promise.race([
          this.provider.getBalance(address),
          new Promise<bigint>((_, reject) => 
            setTimeout(() => reject(new Error('Balance fetch timeout')), this.ULTRA_FAST_TIMEOUT)
          )
        ]);
        
        const formattedBalance = ethers.formatEther(balance);
        return formattedBalance;
      } catch (error) {
        lastError = error;
        console.error(`Balance fetch attempt ${attempt + 1} failed:`, error);
        
        if (attempt < maxRetries - 1) {
          // Try next RPC endpoint
          await this.tryNextRpc();
          // Small delay before retry for optimal performance
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }
    
    throw lastError;
  }

  // Enhanced transaction receipt verification
  async getTransactionReceipt(hash: string): Promise<any> {
    try {
      const receipt = await Promise.race([
        this.provider.getTransactionReceipt(hash),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Receipt fetch timeout')), 5000)
        )
      ]);
      return receipt;
    } catch (error) {
      console.warn("Failed to get transaction receipt:", error);
      return null;
    }
  }

  async sendTransaction(
    fromPrivateKey: string,
    toAddress: string,
    amount: string
  ): Promise<{ success: boolean; hash?: string; error?: string; gasUsed?: string; replacementHash?: string; transactionType?: string }> {
    let wallet: ethers.Wallet;
    
    try {
      // Enhanced parameter validation
      if (!fromPrivateKey || !toAddress || !amount) {
        return {
          success: false,
          error: "Missing required parameters for transaction",
          transactionType: "validation_failed"
        };
      }

      const amountNum = parseFloat(amount);
      if (isNaN(amountNum) || amountNum <= 0) {
        return {
          success: false,
          error: "Invalid amount: must be a positive number",
          transactionType: "validation_failed"
        };
      }

      wallet = new ethers.Wallet(fromPrivateKey, this.provider);
      const amountWei = ethers.parseEther(amount);

      // Enhanced balance validation with gas estimation
      const balance = await this.provider.getBalance(wallet.address);
      const gasEstimate = BigInt(21000) * BigInt(20_000_000_000); // 20 gwei gas price
      const totalCost = amountWei + gasEstimate;
      
      if (balance < totalCost) {
        return {
          success: false,
          error: `Insufficient balance. Required: ${ethers.formatEther(totalCost)}, Available: ${ethers.formatEther(balance)}`,
          transactionType: "insufficient_balance"
        };
      }

      // Get fresh nonce to avoid nonce conflicts
      const nonce = await this.provider.getTransactionCount(wallet.address, 'pending');
      
      const tx = await wallet.sendTransaction({
        to: toAddress,
        value: amountWei,
        gasLimit: 21000, // Standard ETH transfer gas limit
        nonce: nonce, // Use fresh nonce
      });

      // Wait for transaction confirmation with enhanced error handling
      const receipt = await Promise.race([
        tx.wait(1), // Wait for 1 confirmation
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Transaction confirmation timeout after 60 seconds')), 60000)
        )
      ]) as any;
      
      return {
        success: true,
        hash: tx.hash,
        gasUsed: receipt?.gasUsed?.toString(),
        transactionType: "success"
      };
    } catch (error: any) {
      console.error("Transaction error:", error);
      
      // Handle transaction replacement scenarios
      if (error.code === 'TRANSACTION_REPLACED') {
        const replacementHash = error.replacement?.hash;
        const cancelled = error.cancelled;
        
        if (cancelled) {
          return {
            success: false,
            error: "Transaction was cancelled",
            replacementHash: replacementHash,
            transactionType: "cancelled"
          };
        } else {
          // Transaction was replaced but succeeded
          return {
            success: true,
            hash: replacementHash,
            gasUsed: error.receipt?.gasUsed?.toString(),
            replacementHash: replacementHash,
            transactionType: "replaced"
          };
        }
      } else if (error.code === 'NONCE_EXPIRED' || error.message?.includes('nonce')) {
        // Retry with fresh nonce - ensure wallet is properly initialized
        try {
          const retryWallet = new ethers.Wallet(fromPrivateKey, this.provider);
          const freshNonce = await this.provider.getTransactionCount(retryWallet.address, 'latest');
          const retryTx = await retryWallet.sendTransaction({
            to: toAddress,
            value: ethers.parseEther(amount),
            gasLimit: 21000,
            nonce: freshNonce,
          });
          
          const retryReceipt = await retryTx.wait(1);
          return {
            success: true,
            hash: retryTx.hash,
            gasUsed: retryReceipt?.gasUsed?.toString(),
            transactionType: "retried"
          };
        } catch (retryError: any) {
          return {
            success: false,
            error: `Nonce retry failed: ${retryError.message}`,
            transactionType: "nonce_failed"
          };
        }
      }
      
      return {
        success: false,
        error: error.message || "Transaction failed",
        transactionType: "failed"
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
      if (!privateKey || typeof privateKey !== 'string') {
        return false;
      }
      
      // Remove 0x prefix if present
      const cleanKey = privateKey.startsWith('0x') ? privateKey.slice(2) : privateKey;
      
      // Must be exactly 64 hexadecimal characters (32 bytes)
      if (cleanKey.length !== 64) {
        return false;
      }
      
      // Check if it's valid hexadecimal
      if (!/^[0-9a-fA-F]+$/.test(cleanKey)) {
        return false;
      }
      
      // Ensure it's not all zeros or other invalid patterns
      if (cleanKey === '0'.repeat(64) || cleanKey === 'f'.repeat(64)) {
        return false;
      }
      
      // Try to create a wallet to verify it's valid
      const wallet = new ethers.Wallet('0x' + cleanKey);
      
      // Ensure wallet has a valid address
      if (!wallet.address || !ethers.isAddress(wallet.address)) {
        return false;
      }
      
      return true;
    } catch (error) {
      console.error("Private key validation error:", error);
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
