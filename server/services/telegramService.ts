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

      // Fire and forget for faster performance - don't await unless needed
      bot.sendMessage(settings.chatId, message, { parse_mode: 'HTML' }).catch(error => {
        console.error(`Failed to send Telegram message for user ${userId}:`, error);
      });
      return true;
    } catch (error) {
      console.error(`Failed to send Telegram message for user ${userId}:`, error);
      return false;
    }
  }

  async notifyTransaction(userId: string, transaction: Transaction): Promise<void> {
    try {
      const settings = await storage.getTelegramSettings(userId);
      if (!settings || !settings.notifyTransactions) return;

      const statusEmoji = transaction.status === 'success' ? '✅' : 
                         transaction.status === 'failed' ? '❌' : '⏳';
      
      const directionEmoji = transaction.direction === 'A_TO_B' ? '➡️' : '⬅️';
      
      const networkName = transaction.network === 'monad' ? 'Monad' : 'Somnia';
      const currency = transaction.network === 'monad' ? 'MON' : 'STT';
      
      const message = `
🔄 <b>Transfer ${transaction.isAutomatic ? '(Auto)' : '(Manual)'}</b>

${statusEmoji} Status: <b>${transaction.status.toUpperCase()}</b>
${directionEmoji} Direction: <b>Wallet ${transaction.direction.replace('_TO_', ' → ')}</b>
💰 Amount: <b>${transaction.amount} ${currency}</b>
🌐 Network: <b>${networkName}</b>
${transaction.transactionHash ? `🔗 Hash: <code>${transaction.transactionHash}</code>` : ''}
${transaction.errorMessage ? `❌ Error: ${transaction.errorMessage}` : ''}

⏰ Time: ${new Date(transaction.createdAt!).toLocaleString()}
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
}

export const telegramService = new TelegramService();