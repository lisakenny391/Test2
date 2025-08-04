import { walletService } from './walletService';

interface ValidatedTransaction {
  isValid: boolean;
  error?: string;
  estimatedCosts?: any;
}

export class BulkTransferValidator {
  async validateBulkTransfer(
    fromWalletId: string,
    toAddress: string,
    amountPerTransaction: string,
    numberOfTransactions: number
  ): Promise<ValidatedTransaction> {
    try {
      const { storage } = await import('../storage');
      
      // Get wallet details
      const fromWallet = await storage.getWallet(fromWalletId);
      if (!fromWallet) {
        return { isValid: false, error: "Source wallet not found" };
      }

      // Validate address format
      if (!walletService.validateAddress(toAddress)) {
        return { isValid: false, error: "Invalid destination address format" };
      }

      // Validate transaction parameters
      const amountNum = parseFloat(amountPerTransaction);
      if (isNaN(amountNum) || amountNum <= 0) {
        return { isValid: false, error: "Invalid amount per transaction" };
      }

      if (numberOfTransactions <= 0 || numberOfTransactions > 1000) {
        return { isValid: false, error: "Number of transactions must be between 1 and 1000" };
      }

      // Get current balance
      const balance = await walletService.getBalance(fromWallet.address);
      const balanceNum = parseFloat(balance);

      // Calculate total costs including gas
      const totalAmount = amountNum * numberOfTransactions;
      const gasPerTransaction = 0.001; // Estimated gas cost per transaction
      const totalGasCost = gasPerTransaction * numberOfTransactions;
      const totalCost = totalAmount + totalGasCost;

      // Add 10% safety margin for gas price fluctuations
      const safetyMargin = totalCost * 0.1;
      const totalCostWithMargin = totalCost + safetyMargin;

      if (balanceNum < totalCostWithMargin) {
        return {
          isValid: false,
          error: `Insufficient balance for bulk transfer. Required: ${totalCostWithMargin.toFixed(6)}, Available: ${balanceNum.toFixed(6)}`,
          estimatedCosts: {
            totalAmount,
            totalGasCost,
            safetyMargin,
            totalRequired: totalCostWithMargin,
            currentBalance: balanceNum
          }
        };
      }

      return {
        isValid: true,
        estimatedCosts: {
          totalAmount,
          totalGasCost,
          safetyMargin,
          totalRequired: totalCostWithMargin,
          currentBalance: balanceNum
        }
      };
    } catch (error: any) {
      return { isValid: false, error: `Validation failed: ${error.message}` };
    }
  }

  async validateSingleTransfer(
    fromWalletId: string,
    toAddress: string,
    amount: string
  ): Promise<ValidatedTransaction> {
    return this.validateBulkTransfer(fromWalletId, toAddress, amount, 1);
  }
}

export const bulkTransferValidator = new BulkTransferValidator();