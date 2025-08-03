import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { walletService } from "./services/walletService";
import { transferService } from "./services/transferService";
import { insertWalletSchema, insertTransactionSchema, insertTransferConfigSchema } from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Wallet routes
  app.get("/api/wallets", async (req, res) => {
    try {
      const wallets = await storage.getWallets();
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/generate", async (req, res) => {
    try {
      // Generate two wallets
      const walletAData = walletService.generateWallet();
      const walletBData = walletService.generateWallet();

      const walletA = await storage.createWallet({
        address: walletAData.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(walletAData.privateKey),
        name: "Wallet A",
        balance: "0",
        isActive: true,
      });

      const walletB = await storage.createWallet({
        address: walletBData.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(walletBData.privateKey),
        name: "Wallet B",
        balance: "0",
        isActive: true,
      });

      // Create initial transfer config
      await storage.createTransferConfig({
        transferAmount: "0.1",
        intervalSeconds: "60",
        isAutoTransferEnabled: false,
        nextTransferDirection: "A_TO_B",
        lastTransferAt: null,
      });

      await storage.createSystemLog({
        level: "success",
        message: "✓ Wallets generated successfully",
        metadata: { walletAAddress: walletA.address, walletBAddress: walletB.address },
      });

      res.json({
        walletA: { ...walletA, privateKey: walletAData.privateKey },
        walletB: { ...walletB, privateKey: walletBData.privateKey },
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/import", async (req, res) => {
    try {
      const { privateKeyA, privateKeyB } = req.body;

      if (!walletService.validatePrivateKey(privateKeyA) || !walletService.validatePrivateKey(privateKeyB)) {
        return res.status(400).json({ message: "Invalid private keys" });
      }

      // Clear existing wallets
      const existingWallets = await storage.getWallets();
      for (const wallet of existingWallets) {
        await storage.deleteWallet(wallet.id);
      }

      const walletA = new (await import("ethers")).ethers.Wallet(privateKeyA);
      const walletB = new (await import("ethers")).ethers.Wallet(privateKeyB);

      const createdWalletA = await storage.createWallet({
        address: walletA.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(privateKeyA),
        name: "Wallet A",
        balance: "0",
        isActive: true,
      });

      const createdWalletB = await storage.createWallet({
        address: walletB.address,
        encryptedPrivateKey: walletService.encryptPrivateKey(privateKeyB),
        name: "Wallet B",
        balance: "0",
        isActive: true,
      });

      // Update balances
      await transferService.updateWalletBalances();

      await storage.createSystemLog({
        level: "success",
        message: "✓ Private keys imported successfully",
        metadata: { walletAAddress: createdWalletA.address, walletBAddress: createdWalletB.address },
      });

      res.json({ walletA: createdWalletA, walletB: createdWalletB });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/refresh/balance", async (req, res) => {
    try {
      await transferService.updateWalletBalances();
      const wallets = await storage.getWallets();
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/:id/private-key", async (req, res) => {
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
  app.get("/api/transactions", async (req, res) => {
    try {
      const transactions = await storage.getTransactions();
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transactions/manual", async (req, res) => {
    try {
      const { fromWalletId, toAddress, amount } = req.body;
      
      const result = await transferService.executeTransfer(fromWalletId, toAddress, amount, false);
      
      if (result.success) {
        res.json({ success: true, transactionId: result.transactionId });
      } else {
        res.status(400).json({ success: false, error: result.error });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transfer config routes
  app.get("/api/transfer-config", async (req, res) => {
    try {
      const config = await storage.getTransferConfig();
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfer-config", async (req, res) => {
    try {
      const { transferAmount, intervalSeconds, isAutoTransferEnabled } = req.body;
      
      const existing = await storage.getTransferConfig();
      
      if (existing) {
        const updated = await storage.updateTransferConfig({
          transferAmount,
          intervalSeconds,
          isAutoTransferEnabled,
        });
        res.json(updated);
      } else {
        const created = await storage.createTransferConfig({
          transferAmount,
          intervalSeconds,
          isAutoTransferEnabled,
          nextTransferDirection: "A_TO_B",
          lastTransferAt: null,
        });
        res.json(created);
      }

      if (isAutoTransferEnabled) {
        await transferService.startAutoTransfer();
      } else {
        await transferService.stopAutoTransfer();
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transfer control routes
  app.post("/api/transfers/start", async (req, res) => {
    try {
      const success = await transferService.startAutoTransfer();
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/stop", async (req, res) => {
    try {
      await transferService.stopAutoTransfer();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/emergency-stop", async (req, res) => {
    try {
      await transferService.emergencyStopTransfers();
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
      
      walletService.switchNetwork(network);
      
      await storage.createSystemLog({
        level: "info",
        message: `Switched to ${walletService.getCurrentNetwork().name}`,
        metadata: { network, chainId: walletService.getCurrentNetwork().chainId },
      });
      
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
      const wallets = await storage.getWallets();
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
  app.get("/api/system-logs", async (req, res) => {
    try {
      const logs = await storage.getSystemLogs();
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/system-logs", async (req, res) => {
    try {
      await storage.clearSystemLogs();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
