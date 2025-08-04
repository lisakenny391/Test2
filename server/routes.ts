import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { walletService } from "./services/walletService";
import { transferService } from "./services/transferService";
import { telegramService } from "./services/telegramService";
import { globalTelegramService } from "./services/globalTelegramService";
import type { Transaction } from "@shared/schema";
import { setupAuth } from "./auth";
import { 
  insertUserSchema,
  insertWalletSchema, 
  insertTransactionSchema, 
  insertTransferConfigSchema,
  insertSystemLogSchema,
  insertTelegramSettingsSchema
} from "@shared/schema";
import { z } from "zod";
import { nanoid } from "nanoid";

const generateId = () => nanoid();

export async function registerRoutes(app: Express): Promise<Server> {
  // Setup authentication
  setupAuth(app);

  // Simple compatibility route for default user
  app.get("/api/auth/user", async (req, res) => {
    res.json({ id: "default", username: "default_user" });
  });

  // Wallet routes (username-based)
  app.get("/api/wallets/:username", async (req, res) => {
    try {
      const { username } = req.params;
      let user = await storage.getUserByUsername(username);
      
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }
      
      const wallets = await storage.getWallets(user.id);
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/generate", async (req, res) => {
    try {
      const { username, network = "monad" } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }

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

      // Create initial transfer config with minimum 0.2 second interval as requested
      await storage.createTransferConfig({
        userId: user.id,
        transferAmount: "0.001",
        intervalSeconds: "0.2",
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

  app.post("/api/wallets/import", async (req, res) => {
    try {
      const { username, privateKeyA, privateKeyB, network = "monad" } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }

      // Enhanced private key validation with specific error messages
      if (!privateKeyA || !privateKeyB) {
        return res.status(400).json({ 
          message: "Both private keys are required", 
          hint: "Please provide both Wallet A and Wallet B private keys"
        });
      }

      const privateKeyAValid = walletService.validatePrivateKey(privateKeyA);
      const privateKeyBValid = walletService.validatePrivateKey(privateKeyB);
      
      if (!privateKeyAValid || !privateKeyBValid) {
        const errors = [];
        if (!privateKeyAValid) errors.push("Private Key A is invalid or improperly formatted");
        if (!privateKeyBValid) errors.push("Private Key B is invalid or improperly formatted");
        return res.status(400).json({ 
          message: "Invalid private keys detected", 
          details: errors.join(", "),
          hint: "Private keys must be exactly 64 hexadecimal characters (with or without 0x prefix)"
        });
      }

      // Additional validation: ensure private keys can create valid wallets
      try {
        const { ethers } = await import("ethers");
        
        // Simple validation before creating wallets
        const cleanKeyA = privateKeyA.startsWith('0x') ? privateKeyA.slice(2) : privateKeyA;
        const cleanKeyB = privateKeyB.startsWith('0x') ? privateKeyB.slice(2) : privateKeyB;
        
        if (cleanKeyA.length !== 64 || cleanKeyB.length !== 64) {
          return res.status(400).json({ 
            message: "Invalid private key length",
            hint: "Private keys must be exactly 64 hexadecimal characters"
          });
        }
        
        if (!/^[0-9a-fA-F]+$/.test(cleanKeyA) || !/^[0-9a-fA-F]+$/.test(cleanKeyB)) {
          return res.status(400).json({ 
            message: "Invalid private key format",
            hint: "Private keys must contain only hexadecimal characters (0-9, a-f, A-F)"
          });
        }
        
        const testWalletA = new ethers.Wallet(privateKeyA);
        const testWalletB = new ethers.Wallet(privateKeyB);
        
        // Note: Both private keys can be the same since blockchains are Ethereum-compatible
        // This allows users to use the same wallet on both networks if desired

        // Additional security check: Ensure both addresses are valid
        if (!ethers.isAddress(testWalletA.address) || !ethers.isAddress(testWalletB.address)) {
          return res.status(400).json({ 
            message: "Private keys generate invalid wallet addresses",
            hint: "Please verify your private keys are correct"
          });
        }

      } catch (walletError: any) {
        return res.status(400).json({ 
          message: "Failed to create wallets from private keys",
          details: walletError.message || "Invalid private key format",
          hint: "Verify your private keys are in the correct format (64 hexadecimal characters)"
        });
      }

      // Clear existing wallets
      const existingWallets = await storage.getWallets(user.id);
      for (const wallet of existingWallets) {
        await storage.deleteWallet(wallet.id);
      }

      const { ethers } = await import("ethers");
      const walletA = new ethers.Wallet(privateKeyA);
      const walletB = new ethers.Wallet(privateKeyB);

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

  app.post("/api/wallets/refresh/balance", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      await transferService.updateWalletBalances();
      const wallets = await storage.getWallets(user.id);
      res.json(wallets);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/wallets/:id/private-key", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      const wallet = await storage.getWallet(req.params.id);
      if (!wallet || wallet.userId !== user.id) {
        return res.status(404).json({ message: "Wallet not found" });
      }

      const privateKey = walletService.decryptPrivateKey(wallet.encryptedPrivateKey);
      res.json({ privateKey });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Transaction routes
  app.get("/api/transactions/:username", async (req, res) => {
    try {
      const { username } = req.params;
      let user = await storage.getUserByUsername(username);
      
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      const transactions = await storage.getTransactions(user.id);
      res.json(transactions);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Enhanced bulk external transfer route with ultra-fast performance
  app.post("/api/transfers/bulk", async (req, res) => {
    try {
      const { 
        username, 
        fromWalletId, 
        toAddress, 
        amountPerTransaction, 
        numberOfTransactions, 
        intervalSeconds 
      } = req.body;
      
      if (!username || !fromWalletId || !toAddress || !amountPerTransaction || !numberOfTransactions || !intervalSeconds) {
        return res.status(400).json({ error: "Missing required fields for bulk transfer" });
      }

      // Validate constraints
      const maxTransactions = 100000;
      const minInterval = 0.1;
      const numTx = parseInt(numberOfTransactions);
      const interval = parseFloat(intervalSeconds);
      
      if (numTx < 1 || numTx > maxTransactions) {
        return res.status(400).json({ 
          error: `Number of transactions must be between 1 and ${maxTransactions}` 
        });
      }
      
      if (interval < minInterval) {
        return res.status(400).json({ 
          error: `Minimum interval is ${minInterval} seconds for ultra-fast performance` 
        });
      }

      let user = await storage.getUserByUsername(username);
      if (!user) {
        user = await storage.createUser({ username });
      }

      const wallet = await storage.getWallet(fromWalletId);
      if (!wallet || wallet.userId !== user.id) {
        return res.status(404).json({ error: "Wallet not found" });
      }

      // Start bulk transfer process with ultra-fast execution
      const bulkTransferId = generateId();
      
      // Log the bulk transfer start
      await storage.createSystemLog({
        userId: user.id,
        level: "info",
        message: `Starting bulk transfer: ${numTx} transactions to ${toAddress} with ${interval}s intervals`,
        metadata: { bulkTransferId, toAddress, numTx, interval }
      });

      // Execute bulk transfers asynchronously for ultra-fast response
      transferService.executeBulkExternalTransfer({
        bulkTransferId,
        username,
        wallet,
        toAddress,
        amountPerTransaction: parseFloat(amountPerTransaction),
        numberOfTransactions: numTx,
        intervalSeconds: interval
      }).catch(error => {
        console.error("Bulk transfer execution error:", error);
      });

      res.json({ 
        success: true, 
        bulkTransferId,
        message: `Bulk transfer started: ${numTx} transactions with ${interval}s intervals`,
        estimatedCompletionTime: interval * (numTx - 1)
      });

    } catch (error: any) {
      console.error("Bulk transfer error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/transactions/manual", async (req, res) => {
    try {
      const { username, fromWalletId, toAddress, amount } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }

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

  app.post("/api/transactions/send", async (req, res) => {
    try {
      const { username, direction, amount } = req.body;
      
      if (!username || !direction || !amount) {
        return res.status(400).json({ message: "Username, direction, and amount are required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }

      const wallets = await storage.getWallets(user.id);
      const walletA = wallets.find(w => w.name === "Wallet A");
      const walletB = wallets.find(w => w.name === "Wallet B");

      if (!walletA || !walletB) {
        return res.status(404).json({ message: "Wallets not found. Please generate wallets first." });
      }

      let fromWallet, toWallet;
      if (direction === "A_TO_B") {
        fromWallet = walletA;
        toWallet = walletB;
      } else if (direction === "B_TO_A") {
        fromWallet = walletB;
        toWallet = walletA;
      } else {
        return res.status(400).json({ message: "Invalid direction. Use 'A_TO_B' or 'B_TO_A'" });
      }

      const result = await transferService.executeTransfer(fromWallet.id, toWallet.address, amount, false);
      
      if (result.success) {
        // Notify admin of manual transaction
        await globalTelegramService.notifyTransaction(
          user.username,
          fromWallet.name,
          toWallet.name,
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
          toWallet.name,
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

  app.post("/api/wallets/refresh-balances", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }

      // Force refresh wallet balances
      await transferService.updateWalletBalances();
      
      res.json({ success: true, message: "Balances refreshed successfully" });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Network switching endpoint for proper synchronization
  app.post("/api/blockchain/switch-network", async (req, res) => {
    try {
      const { network } = req.body;
      
      if (!network || !["monad", "somnia"].includes(network)) {
        return res.status(400).json({ 
          message: "Invalid network. Must be 'monad' or 'somnia'" 
        });
      }
      
      // Switch the wallet service to the new network
      walletService.switchNetwork(network);
      
      // Verify connection to the new network
      const isConnected = await walletService.isConnected();
      if (!isConnected) {
        return res.status(503).json({ 
          message: `Failed to connect to ${network} network`,
          network: walletService.getCurrentNetwork()
        });
      }
      
      // Update all wallet balances on the new network
      await transferService.updateWalletBalances();
      
      res.json({ 
        success: true, 
        message: `Successfully switched to ${network} network`,
        network: walletService.getCurrentNetwork(),
        connected: isConnected
      });
    } catch (error: any) {
      res.status(500).json({ 
        message: "Network switch failed", 
        error: error.message 
      });
    }
  });

  // Transfer config routes
  app.get("/api/transfer-config/:username", async (req, res) => {
    try {
      const { username } = req.params;
      let user = await storage.getUserByUsername(username);
      
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }
      
      const config = await storage.getTransferConfig(user.id);
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfer-config", async (req, res) => {
    try {
      const { username, transferAmount, intervalSeconds, isAutoTransferEnabled, network = "monad" } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        try {
          // Auto-create user if doesn't exist
          user = await storage.createUser({ username });
        } catch (createError: any) {
          // If user creation fails due to duplicate, try to get the user again
          if (createError.message?.includes('duplicate') || createError.code === '23505') {
            user = await storage.getUserByUsername(username);
            if (!user) {
              throw createError; // Re-throw if still can't find user
            }
          } else {
            throw createError;
          }
        }
      }
      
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
  app.post("/api/transfers/start", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      const success = await transferService.startAutoTransfer();
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/stop", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      await transferService.stopAutoTransfer();
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/emergency-stop", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      await transferService.emergencyStopTransfers();
      await globalTelegramService.notifyEmergencyStop(user.username);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/transfers/resume", async (req, res) => {
    try {
      const { username } = req.body;
      
      if (!username) {
        return res.status(400).json({ message: "Username is required" });
      }
      
      let user = await storage.getUserByUsername(username);
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      // Clear emergency stop and restart transfers if config is enabled
      await transferService.resumeTransfers();
      
      const config = await storage.getTransferConfig();
      if (config && config.isAutoTransferEnabled) {
        const success = await transferService.startAutoTransfer();
        if (success) {
          await globalTelegramService.notifyAutoTransferStart(user.username);
        }
      }
      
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
      
      // Log network switch for default user
      let user = await storage.getUserByUsername("default_user");
      if (!user) {
        user = await storage.createUser({ username: "default_user" });
      }
      
      await globalTelegramService.notifyNetworkSwitch(user.username, oldNetwork, network);
      
      await storage.createSystemLog({
        userId: user.id,
        level: "info",
        message: `Switched to ${walletService.getCurrentNetwork().name}`,
        metadata: { network, chainId: walletService.getCurrentNetwork().chainId },
      });

      // Force refresh wallet balances after network switch
      await transferService.updateWalletBalances();
      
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
  app.get("/api/system-logs/:username", async (req, res) => {
    try {
      const { username } = req.params;
      let user = await storage.getUserByUsername(username);
      
      if (!user) {
        // Auto-create user if doesn't exist
        user = await storage.createUser({ username });
      }
      
      const logs = await storage.getSystemLogs(user.id);
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/system-logs/:username", async (req, res) => {
    try {
      const { username } = req.params;
      const user = await storage.getUserByUsername(username);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      await storage.clearSystemLogs(user.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Single transfer to external wallet endpoint
  app.post("/api/transfers/execute", async (req, res) => {
    try {
      const { username, fromWalletId, toAddress, amount } = req.body;

      if (!username || !fromWalletId || !toAddress || !amount) {
        return res.status(400).json({ message: "All fields are required" });
      }

      let user = await storage.getUserByUsername(username);
      if (!user) {
        user = await storage.createUser({ username });
      }

      const fromWallet = await storage.getWallet(fromWalletId);
      if (!fromWallet) {
        return res.status(404).json({ message: "Source wallet not found" });
      }

      // Validate address format
      if (!walletService.validateAddress(toAddress)) {
        return res.status(400).json({ message: "Invalid external wallet address" });
      }

      // Execute single transfer
      const result = await transferService.executeTransfer(
        fromWalletId,
        toAddress,
        amount.toString(),
        false
      );

      if (result.success) {
        await globalTelegramService.notifyTransaction(
          user.username,
          fromWallet.name,
          toAddress,
          amount,
          fromWallet.network,
          "success",
          result.transactionId,
          false, // not automatic
          fromWallet.address,
          toAddress,
          new Date(),
          undefined, // transaction number will be auto-calculated
          undefined, // wallet balances
          undefined // remaining transactions
        );
        
        res.json({ 
          success: true, 
          message: "Transfer sent successfully",
          transactionId: result.transactionId
        });
      } else {
        res.status(400).json({ 
          success: false, 
          error: result.error 
        });
      }
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get concurrent transfer status endpoint
  app.get("/api/transfers/concurrent-status", async (req, res) => {
    try {
      const status = transferService.getConcurrentTransferStatus();
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // System performance endpoint
  app.get("/api/system/performance", async (req, res) => {
    try {
      const allTransactions = await storage.getTransactions();
      const recentTransactions = allTransactions.filter((tx: Transaction) => 
        tx.createdAt && new Date(tx.createdAt).getTime() > Date.now() - (60 * 60 * 1000) // Last hour
      );
      
      const successfulTransactions = recentTransactions.filter((tx: Transaction) => tx.status === "success");
      const successRate = recentTransactions.length > 0 
        ? Math.round((successfulTransactions.length / recentTransactions.length) * 100)
        : 100;

      res.json({
        successRate,
        totalTransactions: allTransactions.length,
        recentTransactions: recentTransactions.length,
        averageResponseTime: "0.3s" // This would be calculated from actual metrics
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Enhanced bulk transfer endpoint with concurrent processing
  app.post("/api/transfers/bulk", async (req, res) => {
    try {
      const {
        username,
        fromWalletId,
        toAddress,
        amountPerTransaction,
        numberOfTransactions,
        intervalSeconds = 0.1
      } = req.body;

      if (!username || !fromWalletId || !toAddress || !amountPerTransaction || !numberOfTransactions) {
        return res.status(400).json({ message: "All fields are required" });
      }

      let user = await storage.getUserByUsername(username);
      if (!user) {
        user = await storage.createUser({ username });
      }

      const fromWallet = await storage.getWallet(fromWalletId);
      if (!fromWallet) {
        return res.status(404).json({ message: "Source wallet not found" });
      }

      // Validate address format
      if (!walletService.validateAddress(toAddress)) {
        return res.status(400).json({ message: "Invalid external wallet address" });
      }

      // Calculate total cost and validate balance
      const totalAmount = parseFloat(amountPerTransaction) * parseInt(numberOfTransactions);
      const estimatedGas = 0.001 * parseInt(numberOfTransactions);
      const totalCost = totalAmount + estimatedGas;
      
      const currentBalance = parseFloat(fromWallet.balance || "0");
      if (currentBalance < totalCost) {
        return res.status(400).json({ 
          message: "Insufficient balance",
          details: `Need ${totalCost.toFixed(6)} tokens, but wallet has ${currentBalance.toFixed(6)}`,
          required: totalCost,
          available: currentBalance
        });
      }

      // Enhanced concurrent bulk transfer system
      const batchId = `bulk_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
      let successCount = 0;
      const transferPromises: Promise<any>[] = [];
      const intervalMs = Math.max(100, parseFloat(intervalSeconds) * 1000); // Minimum 0.1s (100ms)
      
      // Concurrent execution strategy - process multiple transactions simultaneously
      const concurrencyLimit = Math.min(5, parseInt(numberOfTransactions)); // Max 5 concurrent transfers
      const batches = [];
      
      // Split transactions into concurrent batches
      for (let i = 0; i < parseInt(numberOfTransactions); i += concurrencyLimit) {
        const batch = [];
        for (let j = 0; j < concurrencyLimit && (i + j) < parseInt(numberOfTransactions); j++) {
          batch.push(i + j);
        }
        batches.push(batch);
      }
      
      // Process each batch with ultra-fast timing
      for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
        const batch = batches[batchIndex];
        const batchDelay = batchIndex * intervalMs;
        
        setTimeout(async () => {
          // Execute all transactions in this batch simultaneously
          const batchPromises = batch.map(async (txIndex) => {
            try {
              const result = await transferService.executeTransfer(
                fromWalletId,
                toAddress,
                amountPerTransaction.toString(),
                false
              );

              if (result.success) {
                successCount++;
                console.log(`Bulk transfer ${txIndex + 1}/${numberOfTransactions} completed: ${result.transactionId}`);
                
                // Instant Telegram notification for each successful transfer
                await globalTelegramService.notifyTransaction(
                  user.username,
                  fromWallet.name,
                  toAddress,
                  amountPerTransaction,
                  fromWallet.network,
                  "success",
                  result.transactionId,
                  false, // not automatic
                  fromWallet.address,
                  toAddress,
                  new Date(),
                  txIndex + 1 // transaction number
                );
                
                return { success: true, txIndex: txIndex + 1, transactionId: result.transactionId };
              } else {
                console.error(`Bulk transfer ${txIndex + 1}/${numberOfTransactions} failed: ${result.error}`);
                return { success: false, txIndex: txIndex + 1, error: result.error };
              }
            } catch (error: any) {
              console.error(`Bulk transfer ${txIndex + 1} error:`, error);
              return { success: false, txIndex: txIndex + 1, error: error.message };
            }
          });
          
          // Wait for all transactions in this batch to complete
          await Promise.allSettled(batchPromises);
        }, batchDelay);
      }

      // Notify about bulk transfer start
      try {
        await globalTelegramService.notifyAutoTransferStart(user.username);
      } catch (error) {
        console.error("Failed to send telegram notification:", error);
      }
        
      res.json({ 
        success: true, 
        message: `Bulk transfer started: ${numberOfTransactions} transactions`,
        batchId: batchId,
        estimatedCompletion: Math.max(0.1, parseFloat(intervalSeconds)) * parseInt(numberOfTransactions)
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Telegram settings routes (simplified for global service)
  app.get("/api/telegram/settings/:username", async (req, res) => {
    try {
      res.json({
        enabled: true,
        notifyTransactions: true,
        notifyErrors: true,
        notifyBalanceUpdates: true,
        message: "Using global Telegram service"
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
