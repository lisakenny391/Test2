import { ethers } from "ethers";
import CryptoJS from "crypto-js";

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "default-encryption-key-change-this";
const MONAD_RPC_URLS = [
  "https://testnet-rpc.monad.xyz",
  "https://rpc.ankr.com/monad_testnet", 
  "https://monad-testnet.drpc.org"
];
const MONAD_CHAIN_ID = 10143;

export class WalletService {
  private provider: ethers.JsonRpcProvider;
  private currentRpcIndex = 0;

  constructor() {
    this.provider = this.createProvider();
  }

  private createProvider(): ethers.JsonRpcProvider {
    const rpcUrl = process.env.MONAD_RPC_URL || MONAD_RPC_URLS[this.currentRpcIndex];
    return new ethers.JsonRpcProvider(rpcUrl, MONAD_CHAIN_ID);
  }

  private async tryNextRpc(): Promise<void> {
    this.currentRpcIndex = (this.currentRpcIndex + 1) % MONAD_RPC_URLS.length;
    this.provider = this.createProvider();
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

  async getBalance(address: string): Promise<string> {
    try {
      const balance = await this.provider.getBalance(address);
      return ethers.formatEther(balance);
    } catch (error) {
      console.error("Error getting balance:", error);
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
      });

      const receipt = await tx.wait();
      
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
      new ethers.Wallet(privateKey);
      return true;
    } catch {
      return false;
    }
  }
}

export const walletService = new WalletService();
