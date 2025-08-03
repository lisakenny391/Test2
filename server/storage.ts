import { type Wallet, type InsertWallet, type Transaction, type InsertTransaction, type TransferConfig, type InsertTransferConfig, type SystemLog, type InsertSystemLog } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Wallet operations
  getWallets(): Promise<Wallet[]>;
  getWallet(id: string): Promise<Wallet | undefined>;
  getWalletByAddress(address: string): Promise<Wallet | undefined>;
  getWalletByName(name: string): Promise<Wallet | undefined>;
  createWallet(wallet: InsertWallet): Promise<Wallet>;
  updateWallet(id: string, updates: Partial<Wallet>): Promise<Wallet | undefined>;
  deleteWallet(id: string): Promise<boolean>;

  // Transaction operations
  getTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined>;

  // Transfer config operations
  getTransferConfig(): Promise<TransferConfig | undefined>;
  createTransferConfig(config: InsertTransferConfig): Promise<TransferConfig>;
  updateTransferConfig(updates: Partial<TransferConfig>): Promise<TransferConfig | undefined>;

  // System logs operations
  getSystemLogs(): Promise<SystemLog[]>;
  createSystemLog(log: InsertSystemLog): Promise<SystemLog>;
  clearSystemLogs(): Promise<void>;
}

export class MemStorage implements IStorage {
  private wallets: Map<string, Wallet>;
  private transactions: Map<string, Transaction>;
  private transferConfig: TransferConfig | undefined;
  private systemLogs: Map<string, SystemLog>;

  constructor() {
    this.wallets = new Map();
    this.transactions = new Map();
    this.systemLogs = new Map();
  }

  // Wallet operations
  async getWallets(): Promise<Wallet[]> {
    return Array.from(this.wallets.values());
  }

  async getWallet(id: string): Promise<Wallet | undefined> {
    return this.wallets.get(id);
  }

  async getWalletByAddress(address: string): Promise<Wallet | undefined> {
    return Array.from(this.wallets.values()).find(wallet => wallet.address === address);
  }

  async getWalletByName(name: string): Promise<Wallet | undefined> {
    return Array.from(this.wallets.values()).find(wallet => wallet.name === name);
  }

  async createWallet(insertWallet: InsertWallet): Promise<Wallet> {
    const id = randomUUID();
    const wallet: Wallet = {
      ...insertWallet,
      id,
      createdAt: new Date(),
    };
    this.wallets.set(id, wallet);
    return wallet;
  }

  async updateWallet(id: string, updates: Partial<Wallet>): Promise<Wallet | undefined> {
    const wallet = this.wallets.get(id);
    if (!wallet) return undefined;

    const updatedWallet = { ...wallet, ...updates };
    this.wallets.set(id, updatedWallet);
    return updatedWallet;
  }

  async deleteWallet(id: string): Promise<boolean> {
    return this.wallets.delete(id);
  }

  // Transaction operations
  async getTransactions(): Promise<Transaction[]> {
    return Array.from(this.transactions.values()).sort((a, b) => 
      new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime()
    );
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    return this.transactions.get(id);
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const id = randomUUID();
    const transaction: Transaction = {
      ...insertTransaction,
      id,
      createdAt: new Date(),
    };
    this.transactions.set(id, transaction);
    return transaction;
  }

  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined> {
    const transaction = this.transactions.get(id);
    if (!transaction) return undefined;

    const updatedTransaction = { ...transaction, ...updates };
    this.transactions.set(id, updatedTransaction);
    return updatedTransaction;
  }

  // Transfer config operations
  async getTransferConfig(): Promise<TransferConfig | undefined> {
    return this.transferConfig;
  }

  async createTransferConfig(config: InsertTransferConfig): Promise<TransferConfig> {
    const id = randomUUID();
    this.transferConfig = {
      ...config,
      id,
      updatedAt: new Date(),
    };
    return this.transferConfig;
  }

  async updateTransferConfig(updates: Partial<TransferConfig>): Promise<TransferConfig | undefined> {
    if (!this.transferConfig) return undefined;

    this.transferConfig = {
      ...this.transferConfig,
      ...updates,
      updatedAt: new Date(),
    };
    return this.transferConfig;
  }

  // System logs operations
  async getSystemLogs(): Promise<SystemLog[]> {
    return Array.from(this.systemLogs.values()).sort((a, b) => 
      new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime()
    );
  }

  async createSystemLog(insertLog: InsertSystemLog): Promise<SystemLog> {
    const id = randomUUID();
    const log: SystemLog = {
      ...insertLog,
      id,
      createdAt: new Date(),
    };
    this.systemLogs.set(id, log);

    // Keep only latest 100 logs
    const logs = Array.from(this.systemLogs.values()).sort((a, b) => 
      new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime()
    );
    if (logs.length > 100) {
      const toDelete = logs.slice(100);
      toDelete.forEach(log => this.systemLogs.delete(log.id));
    }

    return log;
  }

  async clearSystemLogs(): Promise<void> {
    this.systemLogs.clear();
  }
}

export const storage = new MemStorage();
