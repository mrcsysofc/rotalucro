import { AppSettings, FuelType, PlatformId } from './types';

export interface PlatformInfo {
  id: PlatformId;
  name: string;
  badgeColor: string;
  available: boolean;
}

export const PLATFORMS: PlatformInfo[] = [
  { id: 'uber', name: 'Uber', badgeColor: '#FFFFFF', available: true },
  { id: '99', name: '99', badgeColor: '#FFCE00', available: false },
  { id: 'indrive', name: 'inDrive', badgeColor: '#A7E92F', available: false },
];

export interface FuelTypeInfo {
  id: FuelType;
  label: string;
  unitLabel: string;
  consumptionLabel: string;
  defaultPrice: number;
  defaultConsumption: number;
}

export const FUEL_TYPES: Record<FuelType, FuelTypeInfo> = {
  gasoline: {
    id: 'gasoline',
    label: 'Gasolina',
    unitLabel: 'R$/L',
    consumptionLabel: 'km/L',
    defaultPrice: 6.1,
    defaultConsumption: 11,
  },
  ethanol: {
    id: 'ethanol',
    label: 'Etanol',
    unitLabel: 'R$/L',
    consumptionLabel: 'km/L',
    defaultPrice: 4.1,
    defaultConsumption: 8,
  },
  gnv: {
    id: 'gnv',
    label: 'GNV',
    unitLabel: 'R$/m³',
    consumptionLabel: 'km/m³',
    defaultPrice: 4.8,
    defaultConsumption: 14,
  },
  electric: {
    id: 'electric',
    label: 'Elétrico',
    unitLabel: 'R$/kWh',
    consumptionLabel: 'km/kWh',
    defaultPrice: 1.1,
    defaultConsumption: 6.5,
  },
};

export const DEFAULT_SETTINGS: AppSettings = {
  activePlatform: 'uber',
  vehicleCost: {
    mode: 'auto',
    fuelType: 'gasoline',
    fuelPrice: 6.1,
    consumptionKmPerUnit: 11,
    maintenancePerKm: 0.25,
    manualCostPerKm: 0.8,
  },
  goals: {
    evaluationMode: 'net',
    minPerKm: 1.5,
    minPerHour: 30,
    cautionTolerancePercent: 15,
  },
};

export function getPlatformInfo(id: PlatformId): PlatformInfo {
  return PLATFORMS.find((p) => p.id === id) ?? PLATFORMS[0];
}
