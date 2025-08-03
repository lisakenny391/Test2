import { storage } from "../storage";
import { walletService } from "./walletService";
import cron from "node-cron";

export class TransferService {
  private transferJob: cron.ScheduledTask | null = null;
  private isTransferInProgress = false;
  private emergencyStop = false;

  async startAutoTransfer(): Promise<boolean> {
    try {
      const config = await storage.getTransferConfig();
      if (!config || !config.isAutoTransferEnabled) {
        await this.logSystem("warning", "Auto transfer not enabled or no config found");
        return false;
      }

      if (this.transferJob) {
        this.transferJob.stop();
      }

      const cronExpression = `*/${config.intervalSeconds} * * * * *`;
      
      this.transferJob = cron.schedule(cronExpression, async () => {
        if (this.isTransferInProgress || this.emergencyStop) return;
        
        await this.executeAutomaticTransfer();
      }, {
        scheduled: false
      });

      this.transferJob.start();
      await this.logSystem("success", `Auto transfer started with ${config.intervalSeconds}s interval`);
      return true;
    } catch (error: any) {
      await this.logSystem("error", `Failed to start auto transfer: ${error.message}`);
      return false;
    }
  }

  async stopAutoTransfer(): Promise<void> {
    if (this.transferJob) {
      this.transferJob.stop();
      this.transferJob = null;
    }
    await this.logSystem("info", "Auto transfer stopped");
  }

  async emergencyStopTransfers(): Promise<void> {
    this.emergencyStop = true;
    await this.stopAutoTransfer();
    await this.logSystem("warning", "Emergency stop activated - all transfers halted");
  }

  async resumeTransfers(): Promise<void> {
    this.emergencyStop = false;
    await this.logSystem("info", "Emergency stop lifted");
  }

  private async executeAutomaticTransfer(): Promise<void> {
    if (this.emergencyStop) return;

    this.isTransferInProgress = true;
    
    try {
      const config = await storage.getTransferConfig();
      if (!config) {
        await this.logSystem("error", "No transfer config found");
        return;
      }

      const wallets = await storage.getWallets();
      const walletA = wallets.find(w => w.name === "Wallet A");
      const walletB = wallets.find(w => w.name === "Wallet B");

      if (!walletA || !walletB) {
        await this.logSystem("error", "Wallet A or B not found");
        return;
      }

      const isAtoB = config.nextTransferDirection === "A_TO_B";
      const fromWallet = isAtoB ? walletA : walletB;
      const toWallet = isAtoB ? walletB : walletA;

      await this.logSystem("info", `Starting automatic transfer: ${fromWallet.name} → ${toWallet.name}`);

      const result = await this.executeTransfer(
        fromWallet.id,
        toWallet.address,
        config.transferAmount,
        true
      );

      if (result.success) {
        // Toggle direction for next transfer
        const nextDirection = isAtoB ? "B_TO_A" : "A_TO_B";
        await storage.updateTransferConfig({
          nextTransferDirection: nextDirection,
          lastTransferAt: new Date(),
        });

        await this.logSystem("success", 
          `✓ Auto transfer completed: ${fromWallet.name}→${toWallet.name} (${config.transferAmount} MON)`
        );
      }
    } catch (error: any) {
      await this.logSystem("error", `Auto transfer failed: ${error.message}`);
    } finally {
      this.isTransferInProgress = false;
    }
  }

  async executeTransfer(
    fromWalletId: string,
    toAddress: string,
    amount: string,
    isAutomatic: boolean = false
  ): Promise<{ success: boolean; transactionId?: string; error?: string }> {
    try {
      const fromWallet = await storage.getWallet(fromWalletId);
      if (!fromWallet) {
        return { success: false, error: "From wallet not found" };
      }

      const toWallet = await storage.getWalletByAddress(toAddress);
      const direction = fromWallet.name === "Wallet A" ? "A_TO_B" : "B_TO_A";

      // Create pending transaction record
      const transaction = await storage.createTransaction({
        fromAddress: fromWallet.address,
        toAddress,
        amount,
        status: "pending",
        direction,
        isAutomatic,
        transactionHash: null,
        errorMessage: null,
        gasUsed: null,
      });

      // Decrypt private key and send transaction
      const privateKey = walletService.decryptPrivateKey(fromWallet.encryptedPrivateKey);
      const result = await walletService.sendTransaction(privateKey, toAddress, amount);

      if (result.success) {
        await storage.updateTransaction(transaction.id, {
          status: "success",
          transactionHash: result.hash,
          gasUsed: result.gasUsed,
        });

        // Update balances
        await this.updateWalletBalances();

        return { success: true, transactionId: transaction.id };
      } else {
        await storage.updateTransaction(transaction.id, {
          status: "failed",
          errorMessage: result.error,
        });

        return { success: false, error: result.error };
      }
    } catch (error: any) {
      await this.logSystem("error", `Transfer execution failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  async updateWalletBalances(): Promise<void> {
    try {
      const wallets = await storage.getWallets();
      
      for (const wallet of wallets) {
        const balance = await walletService.getBalance(wallet.address);
        await storage.updateWallet(wallet.id, { balance });
      }
    } catch (error: any) {
      await this.logSystem("error", `Failed to update balances: ${error.message}`);
    }
  }

  private async logSystem(level: string, message: string, metadata?: any): Promise<void> {
    await storage.createSystemLog({
      level,
      message,
      metadata,
    });
  }

  getTransferStatus(): {
    isRunning: boolean;
    isEmergencyStopped: boolean;
    isTransferInProgress: boolean;
  } {
    return {
      isRunning: this.transferJob?.running || false,
      isEmergencyStopped: this.emergencyStop,
      isTransferInProgress: this.isTransferInProgress,
    };
  }
}

export const transferService = new TransferService();
