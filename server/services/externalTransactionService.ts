import { storage } from '../storage';
import { walletService } from './walletService';
import { transferService } from './transferService';

export class ExternalTransactionService {
  
  // Enhanced external transaction execution with professional features
  async executeExternalTransfer(
    fromWalletId: string,
    toAddress: string,
    amount: string,
    username: string,
    metadata?: any
  ): Promise<{
    success: boolean;
    transactionId?: string;
    transactionHash?: string;
    error?: string;
    details?: any;
  }> {
    try {
      console.log(`🚀 Starting external transfer: ${amount} to ${toAddress}`);
      
      // Get user and wallet
      let user = await storage.getUserByUsername(username);
      if (!user) {
        user = await storage.createUser({ username });
      }

      const fromWallet = await storage.getWallet(fromWalletId);
      if (!fromWallet) {
        return { success: false, error: "Source wallet not found" };
      }

      // Enhanced validation for external transfers
      if (!walletService.validateAddress(toAddress)) {
        return { success: false, error: "Invalid destination address format" };
      }

      // Check if destination is actually external (not one of user's wallets)
      const userWallets = await storage.getWallets(user.id);
      const isActuallyExternal = !userWallets.some(w => w.address.toLowerCase() === toAddress.toLowerCase());
      
      if (!isActuallyExternal) {
        return { success: false, error: "Destination address belongs to your own wallets. Use internal transfer instead." };
      }

      // Enhanced balance validation
      const balance = await walletService.getBalance(fromWallet.address);
      const balanceNum = parseFloat(balance);
      const amountNum = parseFloat(amount);
      const gasEstimate = 0.002; // Conservative gas estimate for external transfers
      const totalRequired = amountNum + gasEstimate;

      if (balanceNum < totalRequired) {
        return {
          success: false,
          error: `Insufficient balance. Required: ${totalRequired.toFixed(6)}, Available: ${balanceNum.toFixed(6)}`
        };
      }

      // Create external transaction record with enhanced metadata
      const transaction = await storage.createTransaction({
        fromAddress: fromWallet.address,
        toAddress,
        amount,
        network: fromWallet.network,
        chainId: fromWallet.chainId,
        status: "pending",
        direction: "EXTERNAL",
        isAutomatic: false,
        transactionType: "external",
        transactionHash: null,
        errorMessage: null,
        gasUsed: null,
      });

      console.log(`📝 Created external transaction record: ${transaction.id}`);

      // Execute the blockchain transaction
      const privateKey = walletService.decryptPrivateKey(fromWallet.encryptedPrivateKey);
      const blockchainResult = await walletService.sendTransaction(privateKey, toAddress, amount);

      if (blockchainResult.success && blockchainResult.hash) {
        // Update transaction with success
        await storage.updateTransaction(transaction.id, {
          status: "success",
          transactionHash: blockchainResult.hash,
          gasUsed: blockchainResult.gasUsed,
          transactionType: "external",
        });

        // Update wallet balances
        await transferService.updateWalletBalances();

        // Enhanced logging
        await storage.createSystemLog({
          userId: user.id,
          level: "success",
          message: `✅ External transfer completed: ${amount} to ${toAddress.slice(0, 8)}...`,
          metadata: {
            transactionId: transaction.id,
            transactionHash: blockchainResult.hash,
            fromAddress: fromWallet.address,
            toAddress,
            amount,
            network: fromWallet.network
          }
        });

        // Send Telegram notification
        try {
          const { telegramService } = await import('./telegramService');
          const updatedTransaction = await storage.getTransaction(transaction.id);
          if (updatedTransaction) {
            await telegramService.notifyTransaction(user.id, updatedTransaction);
            console.log(`📱 External transfer notification sent`);
          }
        } catch (notificationError) {
          console.error("Telegram notification failed:", notificationError);
        }

        console.log(`✅ External transfer completed successfully: ${blockchainResult.hash}`);

        return {
          success: true,
          transactionId: transaction.id,
          transactionHash: blockchainResult.hash,
          details: {
            fromWallet: fromWallet.name,
            toAddress,
            amount,
            network: fromWallet.network,
            gasUsed: blockchainResult.gasUsed
          }
        };
      } else {
        // Handle failure
        await storage.updateTransaction(transaction.id, {
          status: "failed",
          errorMessage: blockchainResult.error || "Transaction execution failed",
        });

        await storage.createSystemLog({
          userId: user.id,
          level: "error",
          message: `❌ External transfer failed: ${blockchainResult.error}`,
          metadata: {
            transactionId: transaction.id,
            error: blockchainResult.error,
            fromAddress: fromWallet.address,
            toAddress,
            amount
          }
        });

        return {
          success: false,
          error: blockchainResult.error || "Transaction execution failed"
        };
      }
    } catch (error: any) {
      console.error("External transfer service error:", error);
      return {
        success: false,
        error: `External transfer failed: ${error.message}`
      };
    }
  }

  // Get enhanced external transaction history
  async getExternalTransactionHistory(username: string): Promise<any[]> {
    try {
      let user = await storage.getUserByUsername(username);
      if (!user) {
        user = await storage.createUser({ username });
      }

      // Get user's wallets
      const userWallets = await storage.getWallets(user.id);
      const walletAddresses = userWallets.map(w => w.address.toLowerCase());

      // Get all transactions
      const allTransactions = await storage.getTransactions();

      // Enhanced filtering for external transactions
      const externalTransactions = allTransactions.filter((tx: any) => {
        const isFromUserWallet = walletAddresses.includes(tx.fromAddress.toLowerCase());
        const isToUserWallet = walletAddresses.includes(tx.toAddress.toLowerCase());
        
        return (
          // Explicitly marked as external
          tx.direction === "EXTERNAL" ||
          tx.transactionType === "external" ||
          // From user wallet to external address
          (isFromUserWallet && !isToUserWallet)
        );
      });

      // Sort by creation date (newest first) and enhance with additional info
      const enhancedTransactions = externalTransactions
        .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
        .map(tx => {
          const fromWallet = userWallets.find(w => w.address.toLowerCase() === tx.fromAddress.toLowerCase());
          return {
            ...tx,
            fromWalletName: fromWallet?.name || "Unknown Wallet",
            formattedAmount: parseFloat(tx.amount).toFixed(6),
            shortHash: tx.transactionHash?.slice(0, 10) + "..." || "Pending",
            shortToAddress: tx.toAddress.slice(0, 8) + "...",
            statusIcon: tx.status === "success" ? "✅" : tx.status === "failed" ? "❌" : "⏳",
            networkDisplay: tx.network?.charAt(0).toUpperCase() + tx.network?.slice(1) || "Unknown"
          };
        });

      return enhancedTransactions;
    } catch (error: any) {
      console.error("Failed to get external transaction history:", error);
      return [];
    }
  }
}

export const externalTransactionService = new ExternalTransactionService();