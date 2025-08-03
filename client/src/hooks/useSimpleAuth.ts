import { useState, useEffect } from 'react';

const STORAGE_KEY = 'wallet_username';

export function useSimpleAuth() {
  const [username, setUsername] = useState<string>('');
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && stored.trim().length > 2) {
      setUsername(stored);
      setIsAuthenticated(true);
    }
    setIsLoading(false);
  }, []);

  const login = (newUsername: string) => {
    const cleanUsername = newUsername.trim().toLowerCase();
    if (cleanUsername.length < 2) {
      throw new Error('Username must be at least 2 characters');
    }
    
    localStorage.setItem(STORAGE_KEY, cleanUsername);
    setUsername(cleanUsername);
    setIsAuthenticated(true);
    
    // Force reload to clear all cached queries
    setTimeout(() => window.location.reload(), 50);
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setUsername('');
    setIsAuthenticated(false);
    window.location.reload();
  };

  return {
    username,
    isAuthenticated,
    isLoading,
    login,
    logout
  };
}