import TelegramBot from 'node-telegram-bot-api';

// Global Telegram service for system-wide notifications
export class GlobalTelegramService {
  private bot: TelegramBot | null = null;
  private readonly botToken = process.env.TELEGRAM_BOT_TOKEN || '7832197481:AAFK-1-TsD3WDrFLXvMLOpCs1n2HycqzmFc';
  private readonly adminChatId = process.env.TELEGRAM_ADMIN_CHAT_ID || '-1002766471265';

  constructor() {
    this.initializeBot();
  }

  private initializeBot(): void {
    try {
      this.bot = new TelegramBot(this.botToken, { polling: false });
    } catch (error) {
      console.error('Failed to initialize global Telegram bot:', error);
    }
  }

  async sendAdminMessage(message: string): Promise<boolean> {
    if (!this.bot) {
      console.error('Telegram bot not initialized');
      return false;
    }

    try {
      // Ultra-fast delivery using process.nextTick for maximum speed
      process.nextTick(() => {
        this.bot!.sendMessage(this.adminChatId, message, { parse_mode: 'HTML' }).catch(error => {
          console.error('Failed to send admin message:', error);
        });
      });
      return true;
    } catch (error) {
      console.error('Failed to send admin message:', error);
      return false;
    }
  }

  async notifyUserLogin(username: string, isNewUser: boolean = false): Promise<void> {
    const status = isNewUser ? 'New User Registration' : 'User Login';
    const emoji = isNewUser ? '🆕' : '👤';
    
    const message = `
${emoji} <b>${status}</b>

👤 Username: <b>${username}</b>
⏰ Time: ${new Date().toLocaleString()}
${isNewUser ? '✨ This is a new user registration!' : ''}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyWalletGenerated(username: string, walletCount: number, network: string): Promise<void> {
    const message = `
🏦 <b>Wallets Generated</b>

👤 User: <b>${username}</b>
💼 Wallets: <b>${walletCount} wallets created</b>
🌐 Network: <b>${network.toUpperCase()}</b>
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyTransaction(username: string, fromWallet: string, toWallet: string, amount: string, network: string, status: string, hash?: string, isAutomatic: boolean = false, fromAddress?: string, toAddress?: string, transactionTime?: Date, transactionNumber?: number, walletBalances?: { walletA: string, walletB: string }, remainingTransactions?: number): Promise<void> {
    const statusEmoji = status === 'success' ? '✅' : status === 'failed' ? '❌' : '⏳';
    const typeEmoji = isAutomatic ? '🤖' : '👨‍💻';
    
    // Get explorer URL based on network
    const explorerUrl = network === 'monad' 
      ? 'https://testnet.monadexplorer.com' 
      : 'https://shannon-explorer.somnia.network';
    
    // Calculate transaction timing if available
    const timingInfo = transactionTime ? 
      (() => {
        const now = new Date();
        const timeDiff = Math.abs(now.getTime() - transactionTime.getTime()) / 1000;
        return timeDiff < 5 ? `⚡ <b>${timeDiff.toFixed(1)}s</b>` : `⏱️ <b>${Math.round(timeDiff)}s</b>`;
      })() : '';
    
    // Enhanced message with transaction numbering and balance info
    const txNumber = transactionNumber ? `#${String(transactionNumber).padStart(3, '0')}` : '';
    const balanceInfo = walletBalances ? 
      `💰 A: ${parseFloat(walletBalances.walletA).toFixed(6)} | B: ${parseFloat(walletBalances.walletB).toFixed(6)} ${network === 'monad' ? 'MON' : 'STT'}` : '';
    const remainingInfo = remainingTransactions !== undefined ? 
      `🔋 ${remainingTransactions} remaining` : '';
    
    const message = `
🤖 <b>AUTO TX ${txNumber}</b> | ${statusEmoji} <b>${status.toUpperCase()}</b>

👤 ${username} | 💸 ${amount} ${network === 'monad' ? 'MON' : 'STT'}
🔄 ${fromWallet} → ${toWallet}
${balanceInfo}
${remainingInfo}

${hash ? `🔗 <a href="${explorerUrl}/tx/${hash}">Explorer</a>` : '⏳ Pending...'}
${timingInfo ? `⚡ ${timingInfo}` : ''}
    `.trim();

    // Fire and forget with error handling for ultra-fast performance
    process.nextTick(() => {
      this.sendAdminMessage(message).catch(err => 
        console.warn('Telegram notification failed (non-critical):', err.message)
      );
    });
  }

  async notifyTransferConfigChange(username: string, interval: string, amount: string, autoEnabled: boolean): Promise<void> {
    const message = `
⚙️ <b>Transfer Configuration Updated</b>

👤 User: <b>${username}</b>
⏱️ Interval: <b>${interval} seconds</b>
💰 Amount: <b>${amount}</b>
🤖 Auto Transfer: <b>${autoEnabled ? 'ENABLED' : 'DISABLED'}</b>
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyAutoTransferStart(username: string): Promise<void> {
    const message = `
🚀 <b>Auto Transfer Started</b>

👤 User: <b>${username}</b>
✅ Automatic transfers are now running
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyAutoTransferStop(username: string, reason?: string): Promise<void> {
    const message = `
🛑 <b>Auto Transfer Stopped</b>

👤 User: <b>${username}</b>
❌ Automatic transfers have been stopped
${reason ? `📝 Reason: ${reason}` : ''}
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyLowBalance(username: string, walletName: string, balance: string, network: string): Promise<void> {
    const message = `
⚠️ <b>Low Balance Alert</b>

👤 User: <b>${username}</b>
🏦 Wallet: <b>${walletName}</b>
💰 Balance: <b>${balance} ${network === 'monad' ? 'MON' : 'STT'}</b>
🌐 Network: <b>${network.toUpperCase()}</b>
⚠️ This wallet has insufficient funds for transfers
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyDirectionSwitch(username: string, oldDirection: string, newDirection: string, reason: string): Promise<void> {
    const message = `
🔄 <b>Transfer Direction Changed</b>

👤 User: <b>${username}</b>
🔄 From: <b>Wallet ${oldDirection.replace('_TO_', ' → ')}</b>
🔄 To: <b>Wallet ${newDirection.replace('_TO_', ' → ')}</b>
📝 Reason: <b>${reason}</b>
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyError(username: string, action: string, error: string): Promise<void> {
    const message = `
❌ <b>Error Occurred</b>

👤 User: <b>${username}</b>
⚠️ Action: <b>${action}</b>
🔴 Error: <code>${error}</code>
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyEmergencyStop(username: string): Promise<void> {
    const message = `
🚨 <b>EMERGENCY STOP ACTIVATED</b>

👤 User: <b>${username}</b>
🛑 All automatic transfers have been halted immediately
⚠️ This is an emergency stop requested by the user
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }

  async notifyNetworkSwitch(username: string, oldNetwork: string, newNetwork: string): Promise<void> {
    const message = `
🌐 <b>Network Switched</b>

👤 User: <b>${username}</b>
🔄 From: <b>${oldNetwork.toUpperCase()}</b>
🔄 To: <b>${newNetwork.toUpperCase()}</b>
⏰ Time: ${new Date().toLocaleString()}
    `.trim();

    await this.sendAdminMessage(message);
  }
}

export const globalTelegramService = new GlobalTelegramService();