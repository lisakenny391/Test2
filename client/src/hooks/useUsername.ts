// Simple hook that always returns a default username
export function useUsername() {
  const username = 'default_user';
  
  return {
    username,
    isLoading: false,
    updateUsername: () => {},
    clearUsername: () => {},
    isAuthenticated: true
  };
}