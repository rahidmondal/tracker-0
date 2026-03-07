import { User } from '@tracker-0/shared';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface AuthState {
  token: string | null;
  user: User | null;
  setAuth: (token: string, user: User) => void;
  clearAuth: () => void;
  isAuthenticated: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,

      setAuth: (token: string, user: User) => {
        set({ token, user });
      },

      clearAuth: () => {
        set({ token: null, user: null });
      },

      isAuthenticated: () => {
        return Boolean(get().token);
      },
    }),
    {
      name: 'tracker-0-auth',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
