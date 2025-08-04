import { 
  type User, type InsertUser,
  type Wallet, type InsertWallet, 
  type Transaction, type InsertTransaction, 
  type TransferConfig, type InsertTransferConfig, 
  type SystemLog, type InsertSystemLog,
  type TelegramSettings, type InsertTelegramSettings,
  users, wallets, transactions, transferConfig, systemLogs, telegramSettings
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;

  // Wallet operations
  getWallets(userId?: string): Promise<Wallet[]>;
  getWallet(id: string): Promise<Wallet | undefined>;
  getWalletByAddress(address: string): Promise<Wallet | undefined>;
  getWalletByName(userId: string, name: string): Promise<Wallet | undefined>;
  createWallet(wallet: InsertWallet): Promise<Wallet>;
  updateWallet(id: string, updates: Partial<Wallet>): Promise<Wallet | undefined>;
  deleteWallet(id: string): Promise<boolean>;

  // Transaction operations
  getTransactions(userId?: string): Promise<Transaction[]>;
  getAllTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined>;

  // Transfer config operations
  getTransferConfig(userId?: string): Promise<TransferConfig | undefined>;
  createTransferConfig(config: InsertTransferConfig): Promise<TransferConfig>;
  updateTransferConfig(userId: string, updates: Partial<TransferConfig>): Promise<TransferConfig | undefined>;

  // System logs operations
  getSystemLogs(userId?: string): Promise<SystemLog[]>;
  createSystemLog(log: InsertSystemLog): Promise<SystemLog>;
  clearSystemLogs(userId?: string): Promise<void>;

  // Telegram settings operations
  getTelegramSettings(userId: string): Promise<TelegramSettings | undefined>;
  createTelegramSettings(settings: InsertTelegramSettings): Promise<TelegramSettings>;
  updateTelegramSettings(userId: string, updates: Partial<TelegramSettings>): Promise<TelegramSettings | undefined>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  // Wallet operations
  async getWallets(userId?: string): Promise<Wallet[]> {
    if (userId) {
      return await db.select().from(wallets).where(eq(wallets.userId, userId));
    }
    return await db.select().from(wallets);
  }

  async getWallet(id: string): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.id, id));
    return wallet || undefined;
  }

  async getWalletByAddress(address: string): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.address, address));
    return wallet || undefined;
  }

  async getWalletByName(userId: string, name: string): Promise<Wallet | undefined> {
    const [wallet] = await db.select().from(wallets)
      .where(and(eq(wallets.userId, userId), eq(wallets.name, name)));
    return wallet || undefined;
  }

  async createWallet(insertWallet: InsertWallet): Promise<Wallet> {
    const [wallet] = await db
      .insert(wallets)
      .values(insertWallet)
      .returning();
    return wallet;
  }

  async updateWallet(id: string, updates: Partial<Wallet>): Promise<Wallet | undefined> {
    const [wallet] = await db
      .update(wallets)
      .set(updates)
      .where(eq(wallets.id, id))
      .returning();
    return wallet || undefined;
  }

  async deleteWallet(id: string): Promise<boolean> {
    const result = await db.delete(wallets).where(eq(wallets.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Transaction operations
  async getTransactions(userId?: string): Promise<Transaction[]> {
    if (userId) {
      // Get transactions for wallets owned by this user
      const userWallets = await db.select({ address: wallets.address }).from(wallets).where(eq(wallets.userId, userId));
      const addresses = userWallets.map(w => w.address);
      
      if (addresses.length === 0) return [];
      
      // Use a more flexible approach for address matching
      const allTransactions = await db.select().from(transactions).orderBy(desc(transactions.createdAt));
      return allTransactions.filter(tx => 
        addresses.includes(tx.fromAddress) || addresses.includes(tx.toAddress)
      );
    }
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  }

  async getAllTransactions(): Promise<Transaction[]> {
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    const [transaction] = await db.select().from(transactions).where(eq(transactions.id, id));
    return transaction || undefined;
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const [transaction] = await db
      .insert(transactions)
      .values(insertTransaction)
      .returning();
    return transaction;
  }

  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined> {
    const [transaction] = await db
      .update(transactions)
      .set(updates)
      .where(eq(transactions.id, id))
      .returning();
    return transaction || undefined;
  }

  // Transfer config operations
  async getTransferConfig(userId?: string): Promise<TransferConfig | undefined> {
    if (userId) {
      const [config] = await db.select().from(transferConfig).where(eq(transferConfig.userId, userId));
      return config || undefined;
    }
    const [config] = await db.select().from(transferConfig);
    return config || undefined;
  }

  async createTransferConfig(config: InsertTransferConfig): Promise<TransferConfig> {
    const [transferConfigResult] = await db
      .insert(transferConfig)
      .values(config)
      .returning();
    return transferConfigResult;
  }

  async updateTransferConfig(userId: string, updates: Partial<TransferConfig>): Promise<TransferConfig | undefined> {
    const [config] = await db
      .update(transferConfig)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(transferConfig.userId, userId))
      .returning();
    return config || undefined;
  }

  // System logs operations
  async getSystemLogs(userId?: string): Promise<SystemLog[]> {
    if (userId) {
      return await db.select().from(systemLogs)
        .where(eq(systemLogs.userId, userId))
        .orderBy(desc(systemLogs.createdAt))
        .limit(100);
    }
    return await db.select().from(systemLogs)
      .orderBy(desc(systemLogs.createdAt))
      .limit(100);
  }

  async createSystemLog(insertLog: InsertSystemLog): Promise<SystemLog> {
    const [log] = await db
      .insert(systemLogs)
      .values(insertLog)
      .returning();

    // Clean up old logs (keep only latest 1000)
    const oldLogs = await db.select({ id: systemLogs.id })
      .from(systemLogs)
      .orderBy(desc(systemLogs.createdAt))
      .offset(1000);
    
    if (oldLogs.length > 0) {
      const logIds = oldLogs.map(log => log.id);
      for (const logId of logIds) {
        await db.delete(systemLogs).where(eq(systemLogs.id, logId));
      }
    }

    return log;
  }

  async clearSystemLogs(userId?: string): Promise<void> {
    if (userId) {
      await db.delete(systemLogs).where(eq(systemLogs.userId, userId));
    } else {
      await db.delete(systemLogs);
    }
  }

  // Telegram settings operations
  async getTelegramSettings(userId: string): Promise<TelegramSettings | undefined> {
    const [settings] = await db.select().from(telegramSettings).where(eq(telegramSettings.userId, userId));
    return settings || undefined;
  }

  async createTelegramSettings(insertSettings: InsertTelegramSettings): Promise<TelegramSettings> {
    const [settings] = await db
      .insert(telegramSettings)
      .values(insertSettings)
      .returning();
    return settings;
  }

  async updateTelegramSettings(userId: string, updates: Partial<TelegramSettings>): Promise<TelegramSettings | undefined> {
    const [settings] = await db
      .update(telegramSettings)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(telegramSettings.userId, userId))
      .returning();
    return settings || undefined;
  }
}

export const storage = new DatabaseStorage();
