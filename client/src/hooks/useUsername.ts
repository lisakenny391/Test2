import { useState, useEffect } from 'react';

export function useUsername() {
  const [username, setUsername] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const storedUsername = localStorage.getItem('walletUsername');
    setUsername(storedUsername);
    setIsLoading(false);
  }, []);

  const updateUsername = (newUsername: string) => {
    localStorage.setItem('walletUsername', newUsername);
    setUsername(newUsername);
  };

  const clearUsername = () => {
    localStorage.removeItem('walletUsername');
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