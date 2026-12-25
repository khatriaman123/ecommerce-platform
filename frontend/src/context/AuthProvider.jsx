import { useEffect, useState } from 'react';
import AuthContext from './AuthContext.js';
import * as authService from '../services/authService.js';

const tokenStorageKey = 'ecommerce-platform.auth-token';

function getStorageErrorMessage() {
  return 'Your browser could not access saved sign-in data. Check your browser storage settings.';
}

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function restoreSession() {
      let savedToken;
      try {
        savedToken = window.localStorage.getItem(tokenStorageKey);
      } catch {
        if (isMounted) {
          setAuthError(getStorageErrorMessage());
          setIsLoading(false);
        }
        return;
      }

      if (!savedToken) {
        if (isMounted) {
          setIsLoading(false);
        }
        return;
      }

      try {
        const currentUser = await authService.getCurrentUser(savedToken);
        if (isMounted) {
          setToken(savedToken);
          setUser(currentUser);
        }
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setUser(null);
        setToken(null);
        if (error.status === 401) {
          try {
            window.localStorage.removeItem(tokenStorageKey);
          } catch {
            setAuthError(
              'Your saved sign-in expired, but this browser could not clear it. Sign in again after checking browser storage settings.',
            );
          }
        } else {
          setAuthError(error.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      isMounted = false;
    };
  }, []);

  async function signIn(credentials) {
    const result = await authService.login(credentials);
    try {
      window.localStorage.setItem(tokenStorageKey, result.token);
    } catch {
      throw new Error(
        'Sign-in succeeded, but your browser could not save the session. Check browser storage settings and try again.',
      );
    }

    setToken(result.token);
    setUser(result.user);
    setAuthError('');
    return result.user;
  }

  async function createAccount(credentials) {
    setAuthError('');
    return authService.register(credentials);
  }

  function clearAuthError() {
    setAuthError('');
  }

  function signOut() {
    let storageError;
    try {
      window.localStorage.removeItem(tokenStorageKey);
    } catch {
      storageError = new Error(
        'You are signed out in this tab, but your browser could not clear the saved session. Refreshing may sign you in again.',
      );
    }

    setUser(null);
    setToken(null);
    setAuthError(storageError ? storageError.message : '');

    if (storageError) {
      throw storageError;
    }
  }

  const value = {
    user,
    token,
    isLoading,
    isAuthenticated: Boolean(user && token),
    authError,
    clearAuthError,
    login: signIn,
    register: createAccount,
    logout: signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export default AuthProvider;
