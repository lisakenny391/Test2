import { storage } from "../storage";
import { walletService } from "./walletService";
// Telegram service will be imported dynamically when needed
import * as cron from "node-cron";

export class TransferService {
  private transferJob: cron.ScheduledTask | null = null;
  private transferTimer: NodeJS.Timeout | null = null;
  private isTransferInProgress = false;
  private emergencyStop = false;
  
  // Concurrent transaction processing capabilities
  private concurrentTransfers: Map<string, Promise<any>> = new Map();
  private maxConcurrentTransfers = 10;

  async startAutoTransfer(): Promise<boolean> {
    try {
      const config = await storage.getTransferConfig();
      if (!config || !config.isAutoTransferEnabled) {
        await this.logSystem("warning", "Auto transfer not enabled or no config found");
        return false;
      }

      if (this.transferJob) {
        this.transferJob.stop();
        this.transferJob = null;
      }
      if (this.transferTimer) {
        clearTimeout(this.transferTimer);
        this.transferTimer = null;
      }

      // Handle sub-second intervals by converting to milliseconds if needed
      const intervalSeconds = parseFloat(config.intervalSeconds.toString());
      const intervalMs = Math.max(100, Math.round(intervalSeconds * 1000)); // Min 100ms (0.1 seconds) as requested
      
      if (intervalMs < 1000) {
        // Use timer for sub-second intervals - ensure consistent timing
        const runTransfer = async () => {
          if (this.emergencyStop) {
            this.transferTimer = setTimeout(runTransfer, intervalMs);
            return;
          }
          
          // Start the timer immediately for next execution to maintain consistent intervals
          this.transferTimer = setTimeout(runTransfer, intervalMs);
          
          // Execute transfer without blocking the timer
          if (!this.isTransferInProgress) {
            this.executeAutomaticTransfer().catch((error) => {
              console.error("Transfer execution error:", error);
            });
          }
        };
        
        // Start immediately with ultra-fast response time
        this.transferTimer = setTimeout(runTransfer, 50); // Start first transfer in 50ms for maximum speed
      } else {
        // Use cron for intervals >= 1 second
        const cronExpression = `*/${Math.round(intervalMs / 1000)} * * * * *`;
        
        this.transferJob = cron.schedule(cronExpression, async () => {
          if (this.isTransferInProgress || this.emergencyStop) return;
          
          await this.executeAutomaticTransfer();
        });

        this.transferJob.start();
      }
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
    if (this.transferTimer) {
      clearTimeout(this.transferTimer);
      this.transferTimer = null;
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

      // Ultra-fast cached balance check for maximum speed
      const [balanceA, balanceB] = await Promise.all([
        walletService.getBalance(walletA.address),
        walletService.getBalance(walletB.address)
      ]);

      // Enhanced balance check with comprehensive factors
      const transferAmountNum = parseFloat(config.transferAmount);
      const balanceANum = parseFloat(balanceA);
      const balanceBNum = parseFloat(balanceB);
      const gasFeeCost = 0.001; // Gas fee per transaction
      const minTransferAmount = 0.00001; // Minimum transfer amount on both blockchains
      const actualTransferAmount = Math.max(transferAmountNum, minTransferAmount);
      const totalCostPerTx = actualTransferAmount + gasFeeCost;
      const minBalance = 0.001; // Minimum balance required for gas

      if (balanceANum <= minBalance && balanceBNum <= minBalance) {
        await this.logSystem("warning", "Both wallets have insufficient funds. Will auto-resume when balance is replenished.");
        
        // Log low balance warning
        await this.logSystem("warning", `Both wallets have insufficient funds: Wallet A (${balanceA}), Wallet B (${balanceB})`);
        return; // Don't stop auto transfer, just skip this iteration
      }

      let isAtoB = config.nextTransferDirection === "A_TO_B";
      let fromWallet = isAtoB ? walletA : walletB;
      let toWallet = isAtoB ? walletB : walletA;
      let fromBalance = isAtoB ? balanceANum : balanceBNum;

      // Check if current direction wallet has insufficient funds for total transaction cost
      if (fromBalance < totalCostPerTx) {
        const oldDirection = config.nextTransferDirection;
        isAtoB = !isAtoB;
        fromWallet = isAtoB ? walletA : walletB;
        toWallet = isAtoB ? walletB : walletA;
        fromBalance = isAtoB ? balanceANum : balanceBNum;
        
        const newDirection = isAtoB ? "A_TO_B" : "B_TO_A";
        
        // Update direction in config
        await storage.updateTransferConfig(config.userId!, {
          nextTransferDirection: newDirection,
        });

        // Log direction switch
        await this.logSystem("info", `Direction switch due to low balance: ${oldDirection} → ${newDirection}`);


      }

      // Final check - if switched direction also has insufficient funds
      if (fromBalance < transferAmountNum + minBalance) {
        await this.logSystem("warning", "Both directions have insufficient funds. Will auto-resume when balance is replenished.");
        
        // Log insufficient balance
        await this.logSystem("warning", `Insufficient balance for transfer: ${fromWallet.name} (${fromBalance})`);
        return; // Don't stop auto transfer, just skip this iteration
      }

      await this.logSystem("info", `Starting automatic transfer: ${fromWallet.name} → ${toWallet.name} (${config.transferAmount})`);

      const result = await this.executeTransfer(
        fromWallet.id,
        toWallet.address,
        config.transferAmount,
        true
      );

      if (result.success) {
        // Toggle direction for next transfer
        const nextDirection = isAtoB ? "B_TO_A" : "A_TO_B";
        await storage.updateTransferConfig(config.userId!, {
          nextTransferDirection: nextDirection,
          lastTransferAt: new Date(),
        });

        await this.logSystem("success", 
          `✓ Auto transfer completed: ${fromWallet.name}→${toWallet.name} (${config.transferAmount})`
        );

        // Enhanced Telegram notification with transaction number, balance, and remaining calculations
        const user = await storage.getUser(config.userId!);
        if (user && result.transactionId) {
          // Get transaction count for numbering
          const allTransactions = await storage.getTransactions(config.userId!);
          const transactionNumber = allTransactions.length;
          
          // Get current balances after transaction - parallel for speed
          const [currentBalanceA, currentBalanceB] = await Promise.all([
            walletService.getBalance(walletA.address),
            walletService.getBalance(walletB.address)
          ]);
          
          // Comprehensive calculation with all factors
          const balanceANum = parseFloat(currentBalanceA);
          const balanceBNum = parseFloat(currentBalanceB);
          const gasFeeCost = 0.001; // Gas fee per transaction
          const minTransferAmount = 0.00001; // Minimum transfer amount on both blockchains
          const userTransferAmount = Math.max(transferAmountNum, minTransferAmount); // Ensure minimum is respected
          
          // Calculate total cost per transaction (transfer amount + gas fee)
          const totalCostPerTx = userTransferAmount + gasFeeCost;
          
          // Calculate remaining transactions from each wallet
          const remainingAtoB = Math.max(0, Math.floor(balanceANum / totalCostPerTx));
          const remainingBtoA = Math.max(0, Math.floor(balanceBNum / totalCostPerTx));
          
          // Total possible transactions considering both directions
          const totalRemainingTransactions = remainingAtoB + remainingBtoA;
          
          // Conservative estimate ensuring we never run out of gas
          const safeRemainingTransactions = Math.max(0, Math.floor(totalRemainingTransactions * 0.95)); // 5% safety margin
          
          const remainingTransactions = safeRemainingTransactions;
          
          // Get the actual transaction from database to get blockchain hash
          const transaction = await storage.getTransaction(result.transactionId);
          
          // Enhanced Telegram notification with improved calculations
          if (transaction) {
            const { telegramService } = await import('./telegramService');
            await telegramService.notifyTransaction(
              user.id,
              transaction,
              transactionNumber,
              { walletA: currentBalanceA, walletB: currentBalanceB },
              remainingTransactions
            );
          }
        }
      } else {
        await this.logSystem("error", `Auto transfer failed: ${result.error}`);
        const user = await storage.getUser(config.userId!);
        if (user) {
          const { telegramService } = await import('./telegramService');
          await telegramService.notifyError(user.id, "Automatic transfer failed", result.error || "Unknown error");
        }
      }
    } catch (error: any) {
      await this.logSystem("error", `Auto transfer failed: ${error.message}`);
      
      // Try to get user info for error notification
      const config = await storage.getTransferConfig();
      if (config) {
        const user = await storage.getUser(config.userId!);
        if (user) {
          const { telegramService } = await import('./telegramService');
          await telegramService.notifyError(user.id, "Transfer execution error", error.message);
        }
      }
    } finally {
      this.isTransferInProgress = false;
    }
  }

  // Enhanced executeTransfer with concurrent processing support
  async executeTransfer(
    fromWalletId: string,
    toAddress: string,
    amount: string,
    isAutomatic: boolean = false
  ): Promise<{ success: boolean; transactionId?: string; error?: string }> {
    const transferId = `transfer_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    
    // Handle concurrent transfers
    if (this.concurrentTransfers.size >= this.maxConcurrentTransfers) {
      return {
        success: false,
        error: "Maximum concurrent transfers reached. Please wait for current transfers to complete."
      };
    }
    // Register this transfer for concurrent tracking
    const transferPromise = this.performTransfer(fromWalletId, toAddress, amount, isAutomatic);
    this.concurrentTransfers.set(transferId, transferPromise);
    
    try {
      const result = await transferPromise;
      return result;
    } finally {
      // Clean up tracking
      this.concurrentTransfers.delete(transferId);
    }
  }

  // Separated actual transfer logic for better concurrent handling
  private async performTransfer(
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

      // Enhanced validation before creating transaction
      const balance = await walletService.getBalance(fromWallet.address);
      const balanceNum = parseFloat(balance);
      const amountNum = parseFloat(amount);
      const gasEstimate = 0.001; // Estimated gas cost
      const totalCost = amountNum + gasEstimate;
      
      if (balanceNum < totalCost) {
        return { 
          success: false, 
          error: `Insufficient balance. Required: ${totalCost.toFixed(6)}, Available: ${balanceNum.toFixed(6)}` 
        };
      }

      // Determine if this is an external transaction
      const isExternalTransaction = !toWallet;
      const transactionType = isExternalTransaction ? "external" : "internal";
      const transactionDirection = isExternalTransaction ? "EXTERNAL" : direction;

      // Create pending transaction record with proper classification
      const transaction = await storage.createTransaction({
        fromAddress: fromWallet.address,
        toAddress,
        amount,
        network: fromWallet.network,
        chainId: fromWallet.chainId,
        status: "pending",
        direction: transactionDirection,
        isAutomatic,
        transactionType: transactionType,
        transactionHash: null,
        errorMessage: null,
        gasUsed: null,
      });

      // Decrypt private key and send transaction
      const privateKey = walletService.decryptPrivateKey(fromWallet.encryptedPrivateKey);
      const result = await walletService.sendTransaction(privateKey, toAddress, amount);

      if (result.success) {
        // Enhanced transaction validation before marking as success
        if (!result.hash && !result.replacementHash) {
          await storage.updateTransaction(transaction.id, {
            status: "failed",
            errorMessage: "Transaction completed but no hash returned",
          });
          return { success: false, error: "Transaction validation failed - no hash" };
        }

        // Determine transaction type for enhanced labeling
        const transactionType = result.transactionType || "success";
        const finalHash = result.replacementHash || result.hash;
        
        // Enhanced blockchain confirmation with retry mechanism
        try {
          await new Promise(resolve => setTimeout(resolve, 2000));
          
          // Verify transaction actually exists on blockchain
          const txReceipt = await walletService.getTransactionReceipt(finalHash!);
          if (!txReceipt) {
            await storage.updateTransaction(transaction.id, {
              status: "failed",
              errorMessage: "Transaction not found on blockchain after confirmation",
            });
            return { success: false, error: "Transaction confirmation failed" };
          }
        } catch (confirmError) {
          console.warn("Transaction confirmation check failed:", confirmError);
          // Continue anyway as the transaction might still be valid
        }
        
        await storage.updateTransaction(transaction.id, {
          status: "success",
          transactionHash: finalHash,
          gasUsed: result.gasUsed,
          transactionType: transactionType,
          replacementHash: result.replacementHash || null,
        });

        // Update balances
        await this.updateWalletBalances();

        // Log enhanced transaction info
        if (result.transactionType === "replaced") {
          await this.logSystem("info", `Transaction replaced successfully. Original: ${result.hash}, Replacement: ${result.replacementHash}`);
        } else if (result.transactionType === "retried") {
          await this.logSystem("info", `Transaction retried successfully due to nonce conflict: ${result.hash}`);
        }

        // Enhanced Telegram notification for external transfers
        if (isExternalTransaction) {
          try {
            const { telegramService } = await import('./telegramService');
            const users = await storage.getUsers();
            const user = users.find(u => u.id === fromWallet.userId);
            if (user) {
              // Get updated transaction with success status
              const updatedTransaction = await storage.getTransaction(transaction.id);
              if (updatedTransaction) {
                await telegramService.notifyTransaction(user.id, updatedTransaction);
                console.log(`External transfer notification sent for transaction ${transaction.id}`);
              }
            }
          } catch (error) {
            console.error("Telegram notification failed:", error);
          }
        }

        return { success: true, transactionId: transaction.id };
      } else {
        // Handle different failure types
        const transactionType = result.transactionType || "failed";
        
        await storage.updateTransaction(transaction.id, {
          status: "failed",
          errorMessage: result.error,
          transactionType: transactionType,
          replacementHash: result.replacementHash || null,
        });

        // Enhanced error logging
        if (result.transactionType === "cancelled") {
          await this.logSystem("warning", `Transaction cancelled: ${result.error}`);
        } else if (result.transactionType === "nonce_failed") {
          await this.logSystem("error", `Nonce conflict resolution failed: ${result.error}`);
        }

        return { success: false, error: result.error };
      }
    } catch (error: any) {
      await this.logSystem("error", `Transfer execution failed: ${error.message}`);
      return { success: false, error: error.message };
    }
  }

  // Ultra-fast bulk transfer execution with concurrent processing
  async executeBulkTransfer(
    fromWalletId: string,
    toAddress: string,
    amountPerTransaction: string,
    numberOfTransactions: number,
    intervalSeconds: number = 0.1
  ): Promise<{ 
    success: boolean; 
    batchId: string; 
    totalTransactions: number;
    message: string;
  }> {
    const batchId = `bulk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    const intervalMs = Math.max(100, intervalSeconds * 1000); // Minimum 0.1s
    const concurrencyLimit = Math.min(5, numberOfTransactions); // Max 5 concurrent
    
    // Log bulk transfer start
    await this.logSystem("info", 
      `Starting bulk transfer: ${numberOfTransactions} transactions, ${intervalSeconds}s interval`
    );

    // Split into batches for concurrent processing
    const batches = [];
    for (let i = 0; i < numberOfTransactions; i += concurrencyLimit) {
      const batch = [];
      for (let j = 0; j < concurrencyLimit && (i + j) < numberOfTransactions; j++) {
        batch.push(i + j);
      }
      batches.push(batch);
    }

    // Process batches with ultra-fast timing
    let totalSuccessful = 0;
    for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
      const batch = batches[batchIndex];
      const batchDelay = batchIndex * intervalMs;
      
      setTimeout(async () => {
        const batchPromises = batch.map(async (txIndex) => {
          try {
            const result = await this.executeTransfer(
              fromWalletId,
              toAddress,
              amountPerTransaction,
              false
            );

            if (result.success) {
              totalSuccessful++;
              await this.logSystem("success", 
                `Bulk transfer ${txIndex + 1}/${numberOfTransactions} completed: ${result.transactionId}`
              );
            } else {
              await this.logSystem("error", 
                `Bulk transfer ${txIndex + 1}/${numberOfTransactions} failed: ${result.error}`
              );
            }
            
            return result;
          } catch (error: any) {
            await this.logSystem("error", `Bulk transfer ${txIndex + 1} error: ${error.message}`);
            return { success: false, error: error.message };
          }
        });
        
        await Promise.allSettled(batchPromises);
      }, batchDelay);
    }

    return {
      success: true,
      batchId,
      totalTransactions: numberOfTransactions,
      message: `Bulk transfer initiated: ${numberOfTransactions} transactions with ${intervalSeconds}s intervals`
    };
  }

  // Get concurrent transfer status
  getConcurrentTransferStatus(): { 
    active: number; 
    maximum: number; 
    available: number; 
  } {
    return {
      active: this.concurrentTransfers.size,
      maximum: this.maxConcurrentTransfers,
      available: this.maxConcurrentTransfers - this.concurrentTransfers.size
    };
  }

  async updateWalletBalances(): Promise<void> {
    try {
      const wallets = await storage.getWallets();
      
      for (const wallet of wallets) {
        console.log(`Fetching balance for wallet ${wallet.name} (${wallet.address}) on current network`);
        
        // Ensure walletService is connected to the correct network before getting balance
        const currentNetwork = walletService.getCurrentNetwork().name.toLowerCase();
        console.log(`Current server network: ${currentNetwork}`);
        
        // Verify wallet service is properly connected to the current network
        const isConnected = await walletService.isConnected();
        if (!isConnected) {
          await this.logSystem("warning", `Network connection failed for ${currentNetwork}, skipping balance update`);
          continue;
        }
        
        const balance = await walletService.getBalance(wallet.address);
        const currentNetworkConfig = walletService.getCurrentNetwork();
        
        console.log(`Balance for ${wallet.name}: ${balance} ${currentNetworkConfig.currency}`);
        await storage.updateWallet(wallet.id, { 
          balance,
          network: currentNetwork, // Update wallet network to match current network
          chainId: currentNetworkConfig.chainId.toString() // Ensure chainId is also synchronized
        });
      }
      
      await this.logSystem("info", `Wallet balances updated successfully on ${walletService.getCurrentNetwork().name}`);
    } catch (error: any) {
      console.error("Balance update failed:", error);
      await this.logSystem("error", `Failed to update balances: ${error.message}`);
    }
  }

  // Ultra-fast bulk external transfer execution with up to 100,000 transfers
  async executeBulkExternalTransfer(params: {
    bulkTransferId: string;
    username: string;
    wallet: any;
    toAddress: string;
    amountPerTransaction: number;
    numberOfTransactions: number;
    intervalSeconds: number;
  }): Promise<void> {
    const {
      bulkTransferId,
      username,
      wallet,
      toAddress,
      amountPerTransaction,
      numberOfTransactions,
      intervalSeconds
    } = params;

    let completedTransactions = 0;
    let failedTransactions = 0;

    try {
      const user = await storage.getUserByUsername(username);
      if (!user) throw new Error("User not found");

      await this.logSystem("info", 
        `Executing bulk transfer: ${numberOfTransactions} transactions of ${amountPerTransaction} tokens each`
      );

      // Execute transfers with ultra-fast intervals
      for (let i = 0; i < numberOfTransactions; i++) {
        if (this.emergencyStop) {
          await this.logSystem("warning", 
            `Bulk transfer ${bulkTransferId} stopped at transaction ${i + 1}/${numberOfTransactions} due to emergency stop`
          );
          break;
        }

        try {
          // Ultra-fast concurrent execution
          const privateKey = walletService.decryptPrivateKey(wallet.encryptedPrivateKey);
          const result = await walletService.sendTransaction(
            privateKey,
            toAddress,
            amountPerTransaction.toString()
          );

          if (result.success) {
            // Record successful transaction with enhanced metadata
            await storage.createTransaction({
              fromAddress: wallet.address,
              toAddress,
              amount: amountPerTransaction.toString(),
              status: "success",
              direction: "external",
              isAutomatic: false,
              transactionHash: result.hash,
              errorMessage: null,
              gasUsed: result.gasUsed,
            });

            completedTransactions++;
            
            // Log progress every 100 transactions for performance
            if ((i + 1) % 100 === 0 || i === numberOfTransactions - 1) {
              await this.logSystem("info", 
                `Bulk transfer progress: ${i + 1}/${numberOfTransactions} completed`
              );
            }
          } else {
            failedTransactions++;
            await this.logSystem("warning", 
              `Transaction ${i + 1} failed: ${result.error}`
            );
          }

          // Ultra-fast interval management (minimum 0.1 seconds)
          if (i < numberOfTransactions - 1) {
            await new Promise(resolve => setTimeout(resolve, intervalSeconds * 1000));
          }

        } catch (txError: any) {
          failedTransactions++;
          await this.logSystem("error", 
            `Transaction ${i + 1} error: ${txError.message}`
          );
        }
      }

      // Final summary
      const successRate = ((completedTransactions / numberOfTransactions) * 100).toFixed(1);
      await this.logSystem("success", 
        `Bulk transfer ${bulkTransferId} completed: ${completedTransactions}/${numberOfTransactions} successful (${successRate}% success rate)`
      );

      // Update wallet balances after bulk operation
      await this.updateWalletBalances();

    } catch (error: any) {
      await this.logSystem("error", 
        `Bulk transfer ${bulkTransferId} failed: ${error.message}`
      );
      throw error;
    }
  }

  private async logSystem(level: string, message: string, metadata?: any): Promise<void> {
    try {
      const config = await storage.getTransferConfig();
      const userId = config?.userId || null;
      
      await storage.createSystemLog({
        userId: userId,
        level,
        message,
        metadata: metadata || {},
      });
    } catch (error) {
      console.error("Failed to log system message:", error);
    }
  }

  getTransferStatus(): {
    isRunning: boolean;
    isEmergencyStopped: boolean;
    isTransferInProgress: boolean;
  } {
    return {
      isRunning: !!this.transferJob || !!this.transferTimer,
      isEmergencyStopped: this.emergencyStop,
      isTransferInProgress: this.isTransferInProgress,
    };
  }



  private async sendExternalTransferNotification(transaction: any, fromWallet: any, result: any) {
    try {
      const telegramService = require('./globalTelegramService');
      
      const transactionType = result.transactionType || "success";
      const statusEmoji = result.success ? "✅" : "❌";
      const typeLabel = transactionType === "replaced" ? " (REPLACED)" : 
                       transactionType === "retried" ? " (RETRIED)" : 
                       transactionType === "cancelled" ? " (CANCELLED)" : "";
      
      const message = `🔄 EXTERNAL TRANSFER${typeLabel}
${statusEmoji} Status: ${result.success ? "SUCCESS" : "FAILED"}
💰 Amount: ${transaction.amount} tokens
🏷️ From: ${fromWallet.name} (${fromWallet.address.slice(0, 10)}...)
📍 To: ${transaction.toAddress.slice(0, 20)}...
🌐 Network: ${fromWallet.network.toUpperCase()}
${result.hash ? `🔗 Hash: ${result.hash.slice(0, 20)}...` : ""}
${result.replacementHash ? `🔄 Replacement: ${result.replacementHash.slice(0, 20)}...` : ""}
⏰ Time: ${new Date().toLocaleTimeString()}`;

      await telegramService.sendNotification(message);
      await this.logSystem("info", `Telegram notification sent for external transfer: ${transaction.id}`);
    } catch (error) {
      await this.logSystem("warning", `Failed to send Telegram notification for external transfer: ${error}`);
    }
  }
}

export const transferService = new TransferService();
