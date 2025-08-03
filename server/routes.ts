import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { walletService } from "./services/walletService";
import { transferService } from "./services/transferService";
import { telegramService } from "./services/telegramService";
import { globalTelegramService } from "./services/globalTelegramService";
import { setupAuth, requireAuth, optionalAuth } from "./auth";
import { 
  insertUserSchema,
  insertWalletSchema, 
  insertTransactionSchema, 
  insertTransferConfigSchema,
  insertSystemLogSchema,
  insertTelegramSettingsSchema
} from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);

  // Authentication routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username || typeof username !== 'string' || username.trim().length === 0) {
        return res.status(400).json({ message: "Username is required" });
      }

      const cleanUsername = username.trim().toLowerCase();

      // Find or create user
      let user = await storage.getUserByUsername(cleanUsername);
      const isNewUser = !user;
      
      if (!user) {
        user = await storage.createUser({ username: cleanUsername });
        await globalTelegramService.notifyUserLogin(cleanUsername, true);
      } else {
        await globalTelegramService.notifyUserLogin(cleanUsername, false);
      }

      // Update last login
      await storage.updateUser(user.id, { lastLoginAt: new Date() });

      // Set session and save it
      (req.session as any).userId = user.id;
      console.log('Setting session userId:', user.id, 'Session ID:', req.sessionID);
      
      // Force session save before responding
      req.session.save((err) => {
        if (err) {
          console.error('Session save error:', err);
          return res.status(500).json({ message: "Session save failed" });
        }
        console.log('Session saved successfully for user:', user.id);
        res.json({ user: { id: user.id, username: user.username } });
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ message: "Could not log out" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });

  app.get("/api/auth/user", requireAuth, async (req, res) => {
    const user = (req as any).user;
    res.json({ id: user.id, username: user.username });
  });

  // Wallet routes (protected)
  app.get("/api/wallets", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const wallets = await storage.getWallets(user.id);
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/generate", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const { network = "monad" } = req.body;

      // Generate two wallets
      const walletAData = walletService.generateWallet();
      const walletBData = walletService.generateWallet();

      const chainId = network === "monad" ? "10143" : "50312";

      const walletA = await storage.createWallet({
        userId: user.id,
        address: walletAData.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(walletAData.privateKey),
        name: "Wallet A",
        network,
        chainId,
        balance: "0",
        isActive: true,
      });

      const walletB = await storage.createWallet({
        userId: user.id,
        address: walletBData.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(walletBData.privateKey),
        name: "Wallet B",
        network,
        chainId,
        balance: "0",
        isActive: true,
      });

      // Create initial transfer config with minimum 1 second interval
      await storage.createTransferConfig({
        userId: user.id,
        transferAmount: "0.001",
        intervalSeconds: "1",
        network,
        isAutoTransferEnabled: false,
        nextTransferDirection: "A_TO_B",
        lastTransferAt: null,
        stopOnInsufficientFunds: false,
      });

      await storage.createSystemLog({
        userId: user.id,
        level: "success",
        message: "✓ Wallets generated successfully",
        metadata: { walletAAddress: walletA.address, walletBAddress: walletB.address, network },
      });

      // Notify admin about wallet generation
      await globalTelegramService.notifyWalletGenerated(user.username, 2, network);

      res.json({
        walletA: { ...walletA, privateKey: walletAData.privateKey },
        walletB: { ...walletB, privateKey: walletBData.privateKey },
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/import", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const { privateKeyA, privateKeyB, network = "monad" } = req.body;

      if (!walletService.validatePrivateKey(privateKeyA) || !walletService.validatePrivateKey(privateKeyB)) {
        return res.status(400).json({ message: "Invalid private keys" });
      }

      // Clear existing wallets
      const existingWallets = await storage.getWallets(user.id);
      for (const wallet of existingWallets) {
        await storage.deleteWallet(wallet.id);
      }

      const walletA = new (await import("ethers")).ethers.Wallet(privateKeyA);
      const walletB = new (await import("ethers")).ethers.Wallet(privateKeyB);

      const chainId = network === "monad" ? "10143" : "50312";

      const createdWalletA = await storage.createWallet({
        userId: user.id,
        address: walletA.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(privateKeyA),
        name: "Wallet A",
        network,
        chainId,
        balance: "0",
        isActive: true,
      });

      const createdWalletB = await storage.createWallet({
        userId: user.id,
        address: walletB.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(privateKeyB),
        name: "Wallet B",
        network,
        chainId,
        balance: "0",
        isActive: true,
      });

      // Update balances
      await transferService.updateWalletBalances();

      await storage.createSystemLog({
        userId: user.id,
        level: "success",
        message: "✓ Private keys imported successfully",
        metadata: { walletAAddress: createdWalletA.address, walletBAddress: createdWalletB.address },
      });

      res.json({
        walletA: { ...createdWalletA, privateKey: privateKeyA },
        walletB: { ...createdWalletB, privateKey: privateKeyB },
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/refresh/balance", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      await transferService.updateWalletBalances();
      const wallets = await storage.getWallets(user.id);
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/:id/private-key", requireAuth, async (req, res) => {
    try {
      const wallet = await storage.getWallet(req.params.id);
      if (!wallet) {
        return res.status(404).json({ message: "Wallet not found" });
      }

      const privateKey = walletService.decryptPrivateKey(wallet.encryptedPrivateKey);
      res.json({ privateKey });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transaction routes
  app.get("/api/transactions", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const transactions = await storage.getTransactions(user.id);
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transactions/manual", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const { fromWalletId, toAddress, amount } = req.body;

      const fromWallet = await storage.getWallet(fromWalletId);
      const toWallet = await storage.getWalletByAddress(toAddress);
      
      if (!fromWallet) {
        return res.status(404).json({ message: "From wallet not found" });
      }

      const result = await transferService.executeTransfer(fromWalletId, toAddress, amount, false);
      
      if (result.success) {
        // Notify admin of manual transaction
        await globalTelegramService.notifyTransaction(
          user.username,
          fromWallet.name,
          toWallet?.name || `External (${toAddress.slice(0, 8)}...)`,
          amount,
          fromWallet.network,
          "success",
          result.transactionId,
          false
        );
        
        res.json({ success: true, transactionId: result.transactionId });
      } else {
        // Notify admin of failed transaction
        await globalTelegramService.notifyTransaction(
          user.username,
          fromWallet.name,
          toWallet?.name || `External (${toAddress.slice(0, 8)}...)`,
          amount,
          fromWallet.network,
          "failed",
          undefined,
          false
        );
        
        res.status(400).json({ success: false, error: result.error });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transfer config routes
  app.get("/api/transfer-config", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const config = await storage.getTransferConfig(user.id);
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfer-config", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const { transferAmount, intervalSeconds, isAutoTransferEnabled, network = "monad" } = req.body;
      
      const existing = await storage.getTransferConfig(user.id);
      
      if (existing) {
        const updated = await storage.updateTransferConfig(user.id, {
          transferAmount,
          intervalSeconds,
          isAutoTransferEnabled,
          network,
        });
        res.json(updated);
      } else {
        const created = await storage.createTransferConfig({
          userId: user.id,
          transferAmount,
          intervalSeconds,
          isAutoTransferEnabled,
          network,
          nextTransferDirection: "A_TO_B",
          lastTransferAt: null,
          stopOnInsufficientFunds: false,
        });
        res.json(created);
      }

      // Notify admin about configuration change
      await globalTelegramService.notifyTransferConfigChange(
        user.username, 
        intervalSeconds, 
        transferAmount, 
        isAutoTransferEnabled
      );

      if (isAutoTransferEnabled) {
        const success = await transferService.startAutoTransfer();
        if (success) {
          await globalTelegramService.notifyAutoTransferStart(user.username);
        }
      } else {
        await transferService.stopAutoTransfer();
        await globalTelegramService.notifyAutoTransferStop(user.username, "Manual stop by user");
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transfer control routes
  app.post("/api/transfers/start", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const success = await transferService.startAutoTransfer();
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/stop", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      await transferService.stopAutoTransfer();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/emergency-stop", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      await transferService.emergencyStopTransfers();
      await globalTelegramService.notifyEmergencyStop(user.username);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/resume", async (req, res) => {
    try {
      await transferService.resumeTransfers();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/transfers/status", async (req, res) => {
    try {
      const status = transferService.getTransferStatus();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Blockchain connection status
  app.get("/api/blockchain/status", async (req, res) => {
    try {
      const isConnected = await walletService.isConnected();
      res.json({ connected: isConnected });
    } catch (error: any) {
      res.status(500).json({ error: "Failed to check connection", connected: false });
    }
  });

  // Network switching route
  app.post("/api/network/switch", async (req, res) => {
    try {
      const { network } = req.body;
      if (!network || typeof network !== 'string') {
        return res.status(400).json({ message: "Network parameter is required" });
      }
      
      const oldNetwork = walletService.getCurrentNetwork().name.toLowerCase();
      walletService.switchNetwork(network);
      
      // Only log if user is authenticated
      const userId = (req.session as any)?.userId;
      if (userId) {
        const user = await storage.getUser(userId);
        if (user) {
          await globalTelegramService.notifyNetworkSwitch(user.username, oldNetwork, network);
        }
        
        await storage.createSystemLog({
          userId,
          level: "info",
          message: `Switched to ${walletService.getCurrentNetwork().name}`,
          metadata: { network, chainId: walletService.getCurrentNetwork().chainId },
        });
      }
      
      res.json({ 
        success: true, 
        currentNetwork: walletService.getCurrentNetwork() 
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get current network info
  app.get("/api/network/current", async (req, res) => {
    try {
      res.json(walletService.getCurrentNetwork());
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Update wallet balance based on current network
  app.post("/api/wallets/refresh-balance", async (req, res) => {
    try {
      const { address } = req.body;
      if (!address) {
        return res.status(400).json({ message: "Address is required" });
      }
      
      const balance = await walletService.getBalance(address);
      
      // Update wallet balance in storage
      const wallets = await storage.getWallets("");
      const wallet = wallets.find(w => w.address === address);
      if (wallet) {
        const updated = await storage.updateWallet(wallet.id, { balance });
      }
      
      res.json({ 
        success: true, 
        balance, 
        network: walletService.getCurrentNetwork().name,
        currency: walletService.getCurrentNetwork().currency
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // System logs routes
  app.get("/api/system-logs", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const logs = await storage.getSystemLogs(user.id);
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/system-logs", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      await storage.clearSystemLogs(user.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Telegram settings routes
  app.get("/api/telegram/settings", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const settings = await storage.getTelegramSettings(user.id);
      res.json(settings || {
        userId: user.id,
        enabled: false,
        notifyTransactions: true,
        notifyErrors: true,
        notifyBalanceUpdates: false,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/telegram/settings", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const { botToken, chatId, enabled, notifyTransactions, notifyErrors, notifyBalanceUpdates } = req.body;

      const existing = await storage.getTelegramSettings(user.id);
      
      if (existing) {
        const updated = await storage.updateTelegramSettings(user.id, {
          botToken,
          chatId,
          enabled,
          notifyTransactions,
          notifyErrors,
          notifyBalanceUpdates,
        });
        res.json(updated);
      } else {
        const created = await storage.createTelegramSettings({
          userId: user.id,
          botToken,
          chatId,
          enabled,
          notifyTransactions,
          notifyErrors,
          notifyBalanceUpdates,
        });
        res.json(created);
      }

      // Initialize bot if enabled
      if (enabled && botToken) {
        await telegramService.initializeBot(user.id);
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/telegram/test", requireAuth, async (req, res) => {
    try {
      const user = (req as any).user;
      const success = await telegramService.testConnection(user.id);
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
