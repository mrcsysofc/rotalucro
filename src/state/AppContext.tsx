import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../domain/platforms';
import { AppSettings, RideEvaluation, RideInput, SavedSimulation } from '../domain/types';
import { syncNativeCaptureSettings } from '../native/uberCapture';
import { loadHistory, loadSettings, saveHistory, saveSettings } from '../storage/storage';

interface AppContextValue {
  isLoaded: boolean;
  settings: AppSettings;
  history: SavedSimulation[];
  updateSettings: (updater: AppSettings | ((prev: AppSettings) => AppSettings)) => void;
  resetSettings: () => void;
  addSimulation: (input: RideInput, result: RideEvaluation) => SavedSimulation;
  deleteSimulation: (id: string) => void;
  clearHistory: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [history, setHistory] = useState<SavedSimulation[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [storedSettings, storedHistory] = await Promise.all([
        loadSettings(),
        loadHistory(),
      ]);
      if (!active) return;
      setSettings(storedSettings);
      syncNativeCaptureSettings(storedSettings);
      setHistory(storedHistory);
      setIsLoaded(true);
    })();
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = useCallback(
    (updater: AppSettings | ((prev: AppSettings) => AppSettings)) => {
      setSettings((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        void saveSettings(next);
        syncNativeCaptureSettings(next);
        return next;
      });
    },
    []
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    void saveSettings(DEFAULT_SETTINGS);
    syncNativeCaptureSettings(DEFAULT_SETTINGS);
  }, []);

  const addSimulation = useCallback(
    (input: RideInput, result: RideEvaluation): SavedSimulation => {
      const entry: SavedSimulation = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        platform: settings.activePlatform,
        evaluationMode: settings.goals.evaluationMode,
        input,
        result,
      };
      setHistory((prev) => {
        const next = [entry, ...prev];
        void saveHistory(next);
        return next;
      });
      return entry;
    },
    [settings.activePlatform, settings.goals.evaluationMode]
  );

  const deleteSimulation = useCallback((id: string) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      void saveHistory(next);
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    void saveHistory([]);
  }, []);

  return (
    <AppContext.Provider
      value={{
        isLoaded,
        settings,
        history,
        updateSettings,
        resetSettings,
        addSimulation,
        deleteSimulation,
        clearHistory,
      }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppState(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppProvider');
  }
  return ctx;
}
