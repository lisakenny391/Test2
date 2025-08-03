import { ethers } from "ethers";

const MONAD_RPC_URLS = [
  "https://testnet-rpc.monad.xyz",
  "https://rpc.ankr.com/monad_testnet", 
  "https://monad-testnet.drpc.org"
];

const MONAD_EXPLORER_URL = "https://testnet-explorer.monad.xyz";
const MONAD_CHAIN_ID = 10143;

export class Web3Service {
  private provider: ethers.JsonRpcProvider;
  private currentRpcIndex = 0;

  constructor() {
    this.provider = this.createProvider();
  }

  private createProvider(): ethers.JsonRpcProvider {
    const rpcUrl = import.meta.env.VITE_MONAD_RPC_URL || MONAD_RPC_URLS[this.currentRpcIndex];
    return new ethers.JsonRpcProvider(rpcUrl, MONAD_CHAIN_ID);
  }

  private async tryNextRpc(): Promise<void> {
    this.currentRpcIndex = (this.currentRpcIndex + 1) % MONAD_RPC_URLS.length;
    this.provider = this.createProvider();
  }

  async isConnected(): Promise<boolean> {
    let attempts = 0;
    const maxAttempts = MONAD_RPC_URLS.length;
    
    while (attempts < maxAttempts) {
      try {
        const network = await this.provider.getNetwork();
        if (network.chainId === BigInt(MONAD_CHAIN_ID)) {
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
    switch (type) {
      case 'tx':
        return `${MONAD_EXPLORER_URL}/tx/${value}`;
      case 'address':
        return `${MONAD_EXPLORER_URL}/address/${value}`;
      default:
        return MONAD_EXPLORER_URL;
    }
  }

  openInExplorer(type: 'tx' | 'address', value: string): void {
    const url = this.getExplorerUrl(type, value);
    window.open(url, '_blank');
  }

  getCurrentRpcUrl(): string {
    return MONAD_RPC_URLS[this.currentRpcIndex];
  }

  getChainInfo(): { chainId: number; currency: string; explorerUrl: string } {
    return {
      chainId: MONAD_CHAIN_ID,
      currency: 'MON',
      explorerUrl: MONAD_EXPLORER_URL
    };
  }
}

export const web3Service = new Web3Service();
