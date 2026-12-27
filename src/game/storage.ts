import { DEFAULT_SETTINGS, SaveData, VehicleId } from './types';

const STORAGE_KEY = 'city_drive_tokyo_v2';

export function getDefaultSaveData(): SaveData {
  return {
    selectedVehicle: VehicleId.Drift,
    vehicleColor: 'tokyo_midnight',
    completedMissions: [],
    discoveredLandmarks: [],
    credits: 1200,
    bestTimes: {},
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = getDefaultSaveData();
    return {
      selectedVehicle:
        parsed.selectedVehicle && Object.values(VehicleId).includes(parsed.selectedVehicle)
          ? parsed.selectedVehicle
          : defaults.selectedVehicle,
      vehicleColor: typeof parsed.vehicleColor === 'string' ? parsed.vehicleColor : defaults.vehicleColor,
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions.filter((x) => typeof x === 'string')
        : [],
      discoveredLandmarks: Array.isArray(parsed.discoveredLandmarks)
        ? parsed.discoveredLandmarks.filter((x) => typeof x === 'string')
        : [],
      credits: typeof parsed.credits === 'number' && Number.isFinite(parsed.credits)
        ? parsed.credits
        : defaults.credits,
      bestTimes: parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
      },
    };
  } catch {
    return getDefaultSaveData();
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearSaveData(): SaveData {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return getDefaultSaveData();
}
