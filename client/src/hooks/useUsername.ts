import { useState, useEffect } from 'react';

export function useUsername() {
  const [username, setUsername] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUsername = localStorage.getItem('wallet_username');
    setUsername(storedUsername);
    setIsLoading(false);
  }, []);

  const updateUsername = (newUsername: string) => {
    localStorage.setItem('wallet_username', newUsername);
    setUsername(newUsername);
  };

  const clearUsername = () => {
    localStorage.removeItem('wallet_username');
    setUsername(null);
  };

  return {
    username,
    isLoading,
    updateUsername,
    clearUsername,
    isAuthenticated: !!username
  };
}