// Clear localStorage and reset authentication
if (typeof window !== 'undefined') {
  localStorage.clear();
  sessionStorage.clear();
  console.log('All storage cleared');
}