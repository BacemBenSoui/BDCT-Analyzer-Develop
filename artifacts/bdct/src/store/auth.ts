import { create } from 'zustand';
import { UserWithStructure } from '@workspace/api-client-react';

interface AuthState {
  token: string | null;
  user: UserWithStructure | null;
  setAuth: (token: string, user: UserWithStructure) => void;
  clearAuth: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: localStorage.getItem('token'),
  user: null,
  setAuth: (token, user) => {
    localStorage.setItem('token', token);
    set({ token, user });
  },
  clearAuth: () => {
    localStorage.removeItem('token');
    set({ token: null, user: null });
  },
  isAuthenticated: () => !!get().token,
}));
