import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS } from '../domain/platforms';
import { AppSettings, SavedSimulation } from '../domain/types';

const SETTINGS_KEY = '@rotalucro/settings:v1';
const HISTORY_KEY = '@rotalucro/history:v1';
const MAX_HISTORY_ITEMS = 200;

export async function loadSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      activePlatform: parsed.activePlatform ?? DEFAULT_SETTINGS.activePlatform,
      vehicleCost: {
        ...DEFAULT_SETTINGS.vehicleCost,
        ...(parsed.vehicleCost ?? {}),
      },
      goals: {
        ...DEFAULT_SETTINGS.goals,
        ...(parsed.goals ?? {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function loadHistory(): Promise<SavedSimulation[]> {
  try {
    const raw = await AsyncStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedSimulation[]) : [];
  } catch {
    return [];
  }
}

export async function saveHistory(items: SavedSimulation[]): Promise<void> {
  const trimmed = items.slice(0, MAX_HISTORY_ITEMS);
  await AsyncStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
}
