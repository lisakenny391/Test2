import CryptoJS from "crypto-js";

const STORAGE_ENCRYPTION_KEY = "monad-auto-transfer-key";

export class EncryptionService {
  private getKey(): string {
    // Use a combination of factors for client-side encryption with enhanced security
    const userAgent = navigator.userAgent;
    const timestamp = localStorage.getItem("app_session_start") || Date.now().toString();
    const screenResolution = `${screen.width}x${screen.height}`;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Create a more complex key derivation using PBKDF2
    const salt = CryptoJS.SHA256(userAgent + screenResolution + timezone).toString();
    const keyMaterial = STORAGE_ENCRYPTION_KEY + timestamp;
    
    // Use PBKDF2 with 10000 iterations for stronger key derivation
    return CryptoJS.PBKDF2(keyMaterial, salt, {
      keySize: 256/32,
      iterations: 10000
    }).toString();
  }

  encryptData(data: string): string {
    return CryptoJS.AES.encrypt(data, this.getKey()).toString();
  }

  decryptData(encryptedData: string): string {
    try {
      const bytes = CryptoJS.AES.decrypt(encryptedData, this.getKey());
      return bytes.toString(CryptoJS.enc.Utf8);
    } catch (error) {
      console.error("Decryption failed:", error);
      return "";
    }
  }

  storeSecurely(key: string, value: string): void {
    const encrypted = this.encryptData(value);
    localStorage.setItem(key, encrypted);
  }

  retrieveSecurely(key: string): string {
    const encrypted = localStorage.getItem(key);
    if (!encrypted) return "";
    return this.decryptData(encrypted);
  }

  clearSecureStorage(): void {
    const keys = Object.keys(localStorage).filter(key => 
      key.startsWith("wallet_") || key.startsWith("transfer_") || key.startsWith("app_session")
    );
    keys.forEach(key => localStorage.removeItem(key));
    
    // Clear any cached data in memory
    if (window.crypto && window.crypto.subtle) {
      // Force garbage collection of sensitive data
      window.location.reload();
    }
  }

  initializeSession(): void {
    if (!localStorage.getItem("app_session_start")) {
      localStorage.setItem("app_session_start", Date.now().toString());
    }
    
    // Set up auto-logout after 30 minutes of inactivity
    this.setupAutoLogout();
  }

  private setupAutoLogout(): void {
    const THIRTY_MINUTES = 30 * 60 * 1000;
    let lastActivity = Date.now();
    
    const updateActivity = () => {
      lastActivity = Date.now();
      localStorage.setItem("last_activity", lastActivity.toString());
    };

    // Track user activity
    ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'].forEach(event => {
      document.addEventListener(event, updateActivity, true);
    });

    // Check for inactivity every minute
    setInterval(() => {
      const storedActivity = localStorage.getItem("last_activity");
      const lastActivityTime = storedActivity ? parseInt(storedActivity) : lastActivity;
      
      if (Date.now() - lastActivityTime > THIRTY_MINUTES) {
        this.clearSecureStorage();
        alert("Session expired due to inactivity. Private keys have been cleared for security.");
        window.location.reload();
      }
    }, 60000);
  }
}

export const encryption = new EncryptionService();
