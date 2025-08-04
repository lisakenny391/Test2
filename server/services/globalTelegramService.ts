import { storage } from '../storage';

class TelegramService {
  private botToken: string | null = null;
  private chatId: string | null = null;
  private isEnabled: boolean = false;

  constructor() {
    this.initializeFromConfig();
  }

  private async initializeFromConfig() {
    try {
      const config = await storage.getTransferConfig("default_user");
      if (config) {
        this.botToken = config.telegramBotToken || null;
        this.chatId = config.telegramChatId || null;
        this.isEnabled = config.telegramEnabled || false;
      }
    } catch (error) {
      console.log("Telegram service: Failed to initialize from config");
    }
  }

  async updateConfig(botToken?: string, chatId?: string, enabled?: boolean) {
    if (botToken !== undefined) this.botToken = botToken;
    if (chatId !== undefined) this.chatId = chatId;
    if (enabled !== undefined) this.isEnabled = enabled;
  }

  async sendNotification(message: string): Promise<boolean> {
    if (!this.isEnabled || !this.botToken || !this.chatId) {
      console.log("Telegram notification skipped: service not configured");
      return false;
    }

    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          chat_id: this.chatId,
          text: message,
          parse_mode: 'HTML'
        }),
      });

      if (response.ok) {
        console.log("Telegram notification sent successfully");
        return true;
      } else {
        console.error("Telegram notification failed:", await response.text());
        return false;
      }
    } catch (error) {
      console.error("Telegram notification error:", error);
      return false;
    }
  }

  isConfigured(): boolean {
    return this.isEnabled && !!this.botToken && !!this.chatId;
  }
}

// Global instance
const telegramService = new TelegramService();

export { telegramService };
export default telegramService;