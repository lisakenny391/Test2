import { ethers } from "ethers";
import CryptoJS from "crypto-js";

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || "default-encryption-key-change-this";
const MONAD_RPC_URL = process.env.MONAD_RPC_URL || "https://rpc.monad.xyz";

export class WalletService {
  private provider: ethers.JsonRpcProvider;

  constructor() {
    this.provider = new ethers.JsonRpcProvider(MONAD_RPC_URL);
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
