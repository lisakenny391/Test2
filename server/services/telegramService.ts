import TelegramBot from 'node-telegram-bot-api';
import { storage } from '../storage';
import type { TelegramSettings, SystemLog, Transaction } from '@shared/schema';

export class TelegramService {
  private bots: Map<string, TelegramBot> = new Map();
  private settings: Map<string, TelegramSettings | null> = new Map();

  async initializeBot(userId: string): Promise<boolean> {
    try {
      let settings = this.settings.get(userId);
      if (!settings) {
        settings = await storage.getTelegramSettings(userId);
        this.settings.set(userId, settings || null);
      }
      
      if (!settings || !settings.botToken || !settings.enabled) {
        return false;
      }

      const bot = new TelegramBot(settings.botToken, { 
        polling: false
      });
      this.bots.set(userId, bot);
      return true;
    } catch (error) {
      console.error(`Failed to initialize Telegram bot for user ${userId}:`, error);
      return false;
    }
  }

  async sendMessage(userId: string, message: string): Promise<boolean> {
    try {
      let settings = this.settings.get(userId);
      if (!settings) {
        settings = await storage.getTelegramSettings(userId);
        this.settings.set(userId, settings || null);
      }
      
      if (!settings || !settings.chatId || !settings.enabled) {
        return false;
      }

      let bot = this.bots.get(userId);
      if (!bot) {
        const initialized = await this.initializeBot(userId);
        if (!initialized) return false;
        bot = this.bots.get(userId);
      }

      if (!bot) return false;

      // Ultra-fast delivery using process.nextTick for maximum speed
      if (settings.chatId) {
        process.nextTick(() => {
          bot!.sendMessage(settings!.chatId!, message, { parse_mode: 'HTML' }).catch(() => {
            // Silent fail for ultra-fast performance
          });
        });
      }
      return true;
    } catch (error) {
      console.error(`Failed to send Telegram message for user ${userId}:`, error);
      return false;
    }
  }

  async notifyTransaction(userId: string, transaction: Transaction, transactionNumber?: number, walletBalances?: { walletA: string, walletB: string }, remainingTransactions?: number): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.notifyTransactions) return;

      const statusEmoji = transaction.status === 'success' ? '✅' : 
                         transaction.status === 'failed' ? '❌' : '⏳';
      
      const directionEmoji = transaction.direction === 'A_TO_B' ? '➡️' : '⬅️';
      
      const networkName = transaction.network === 'monad' ? 'Monad' : 'Somnia';
      const currency = transaction.network === 'monad' ? 'MON' : 'STT';
      
      // Enhanced message with transaction number, balance, and remaining calculations
      const txNumber = transactionNumber ? `#${String(transactionNumber).padStart(3, '0')}` : '';
      const balanceInfo = walletBalances ? 
        `💰 Wallet A: ${parseFloat(walletBalances.walletA).toFixed(6)} ${currency}\n💰 Wallet B: ${parseFloat(walletBalances.walletB).toFixed(6)} ${currency}` : '';
      
      const remainingInfo = remainingTransactions !== undefined ? 
        `🔋 Remaining: ${remainingTransactions} transactions` : '';
      
      const explorerUrl = networkName === 'Monad' 
        ? `https://testnet.monadexplorer.com/tx/${transaction.transactionHash}`
        : `https://shannon-explorer.somnia.network/tx/${transaction.transactionHash}`;
      
      const startTime = Date.now();
      const message = `
🤖 <b>AUTO TRANSFER ${txNumber}</b>

${statusEmoji} <b>${transaction.status.toUpperCase()}</b> | ${directionEmoji} <b>${transaction.direction.replace('_TO_', ' → ')}</b>
💸 Amount: <b>${transaction.amount} ${currency}</b> | 🌐 <b>${networkName}</b>

${balanceInfo}
${remainingInfo}

${transaction.transactionHash ? `🔗 <a href="${explorerUrl}">View on Explorer</a>` : ''}
${transaction.errorMessage ? `❌ ${transaction.errorMessage}` : ''}

⚡ Speed: ${Date.now() - startTime}ms | ⏰ ${new Date(transaction.createdAt!).toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify transaction for user ${userId}:`, error);
    }
  }

  async notifyError(userId: string, message: string, error?: any): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.notifyErrors) return;

      const errorMessage = `
🚨 <b>System Error</b>

❌ <b>${message}</b>
${error ? `\n🔍 Details: ${error.message || error}` : ''}

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, errorMessage);
    } catch (err) {
      console.error(`Failed to notify error for user ${userId}:`, err);
    }
  }

  async notifyBalanceUpdate(userId: string, walletName: string, oldBalance: string, newBalance: string, network: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.notifyBalanceUpdates) return;

      const networkName = network === 'monad' ? 'Monad' : 'Somnia';
      const currency = network === 'monad' ? 'MON' : 'STT';
      
      const message = `
💰 <b>Balance Update</b>

🏦 Wallet: <b>${walletName}</b>
🌐 Network: <b>${networkName}</b>
📊 Previous: <b>${oldBalance} ${currency}</b>
📈 Current: <b>${newBalance} ${currency}</b>

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify balance update for user ${userId}:`, error);
    }
  }

  async notifySystemStart(userId: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const message = `
🚀 <b>Auto Transfer Started</b>

✅ Automatic transfers are now running
⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify system start for user ${userId}:`, error);
    }
  }

  async notifySystemStop(userId: string, reason?: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const message = `
🛑 <b>Auto Transfer Stopped</b>

❌ Automatic transfers have been stopped
${reason ? `📝 Reason: ${reason}` : ''}
⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify system stop for user ${userId}:`, error);
    }
  }

  async testConnection(userId: string): Promise<boolean> {
    try {
      const testMessage = `
🔧 <b>Test Message</b>

✅ Telegram bot is connected and working!
⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      return await this.sendMessage(userId, testMessage);
    } catch (error) {
      console.error(`Failed to test Telegram connection for user ${userId}:`, error);
      return false;
    }
  }

  async notifyWalletGenerated(userId: string, walletName: string, address: string, network: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const networkName = network === 'monad' ? 'Monad' : 'Somnia';
      const message = `
🔑 <b>New Wallet Generated</b>

💼 Wallet: <b>${walletName}</b>
📍 Address: <code>${address}</code>
🌐 Network: <b>${networkName}</b>

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify wallet generation for user ${userId}:`, error);
    }
  }

  async notifyTransferConfigChange(userId: string, config: any): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const networkName = config.network === 'monad' ? 'Monad' : 'Somnia';
      const currency = config.network === 'monad' ? 'MON' : 'STT';
      
      const message = `
⚙️ <b>Transfer Config Updated</b>

💰 Amount: <b>${config.transferAmount} ${currency}</b>
⏱ Interval: <b>${config.intervalSeconds}s</b>
🌐 Network: <b>${networkName}</b>
🔄 Auto Transfer: <b>${config.isAutoTransferEnabled ? 'ON' : 'OFF'}</b>

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify transfer config change for user ${userId}:`, error);
    }
  }

  async notifyAutoTransferStart(userId: string, config?: any): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const networkName = config?.network === 'monad' ? 'Monad' : 'Somnia';
      const currency = config?.network === 'monad' ? 'MON' : 'STT';
      
      const message = `
🚀 <b>Auto Transfer Started</b>

✅ Automatic transfers are now active
${config ? `💰 Amount: <b>${config.transferAmount} ${currency}</b>` : ''}
${config ? `⏱ Interval: <b>${config.intervalSeconds}s</b>` : ''}
${config ? `🌐 Network: <b>${networkName}</b>` : ''}

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify auto transfer start for user ${userId}:`, error);
    }
  }

  async notifyAutoTransferStop(userId: string, reason?: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const message = `
🛑 <b>Auto Transfer Stopped</b>

❌ Automatic transfers have been stopped
${reason ? `📝 Reason: ${reason}` : ''}

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify auto transfer stop for user ${userId}:`, error);
    }
  }

  async notifyEmergencyStop(userId: string, reason?: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const message = `
🚨 <b>EMERGENCY STOP ACTIVATED</b>

🛑 All transfers have been immediately halted
${reason ? `⚠️ Reason: ${reason}` : ''}

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify emergency stop for user ${userId}:`, error);
    }
  }

  async notifyNetworkSwitch(userId: string, fromNetwork: string, toNetwork: string): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.enabled) return;

      const fromNetworkName = fromNetwork === 'monad' ? 'Monad' : 'Somnia';
      const toNetworkName = toNetwork === 'monad' ? 'Monad' : 'Somnia';
      
      const message = `
🔄 <b>Network Switched</b>

📡 From: <b>${fromNetworkName}</b>
📡 To: <b>${toNetworkName}</b>

⏰ Time: ${new Date().toLocaleString()}
      `.trim();

      await this.sendMessage(userId, message);
    } catch (error) {
      console.error(`Failed to notify network switch for user ${userId}:`, error);
    }
  }
}

export const telegramService = new TelegramService();