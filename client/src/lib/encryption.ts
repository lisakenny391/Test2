import CryptoJS from "crypto-js";

const STORAGE_ENCRYPTION_KEY = "monad-auto-transfer-key";

export class EncryptionService {
  private getKey(): string {
    // Use a combination of factors for client-side encryption
    const userAgent = navigator.userAgent;
    const timestamp = localStorage.getItem("app_session_start") || Date.now().toString();
    return CryptoJS.SHA256(STORAGE_ENCRYPTION_KEY + userAgent + timestamp).toString();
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
      key.startsWith("wallet_") || key.startsWith("transfer_")
    );
    keys.forEach(key => localStorage.removeItem(key));
  }

  initializeSession(): void {
    if (!localStorage.getItem("app_session_start")) {
      localStorage.setItem("app_session_start", Date.now().toString());
    }
  }
}

export const encryption = new EncryptionService();
