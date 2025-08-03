import { ethers } from "ethers";

const MONAD_RPC_URL = import.meta.env.VITE_MONAD_RPC_URL || "https://rpc.monad.xyz";

export class Web3Service {
  private provider: ethers.JsonRpcProvider;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(MONAD_RPC_URL);
  }

  async isConnected(): Promise<boolean> {
    try {
      await this.provider.getNetwork();
      return true;
    } catch (error) {
      console.error("Web3 connection failed:", error);
      return false;
    }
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
}

export const web3Service = new Web3Service();
