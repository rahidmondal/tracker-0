import { create } from 'zustand';

interface NetworkState {
  isOffline: boolean;
  _setOffline: (offline: boolean) => void;
}

export const useNetworkStore = create<NetworkState>()(set => ({
  isOffline: !navigator.onLine,
  _setOffline: (offline: boolean) => {
    set({ isOffline: offline });
  },
}));

let _listenersAttached = false;

export function initNetworkListeners() {
  if (_listenersAttached) return;
  _listenersAttached = true;

  const setOffline = useNetworkStore.getState()._setOffline;
  window.addEventListener('offline', () => {
    setOffline(true);
  });
  window.addEventListener('online', () => {
    setOffline(false);
  });
}
