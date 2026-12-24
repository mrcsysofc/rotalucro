export type PlatformId = 'uber' | '99' | 'indrive';

export type FuelType = 'gasoline' | 'ethanol' | 'gnv' | 'electric';

export type CostMode = 'auto' | 'manual';

export type EvaluationMode = 'net' | 'gross';

export type Verdict = 'accept' | 'consider' | 'reject';

export interface VehicleCostConfig {
  mode: CostMode;
  fuelType: FuelType;
  /** Preço por litro (gasolina/etanol), m³ (GNV) ou kWh (elétrico) */
  fuelPrice: number;
  /** Rendimento em km por litro, m³ ou kWh */
  consumptionKmPerUnit: number;
  /** Reserva de manutenção, óleo, pneus e depreciação em R$/km */
  maintenancePerKm: number;
  /** Custo total manual por km quando mode === 'manual' */
  manualCostPerKm: number;
}

export interface TargetGoals {
  /** 'net' avalia pelo ganho líquido (padrão); 'gross' avalia pelo valor bruto */
  evaluationMode: EvaluationMode;
  minPerKm: number;
  minPerHour: number;
  /** Percentual abaixo da meta ainda considerado sinal amarelo (ex: 15 = 15%) */
  cautionTolerancePercent: number;
}

export interface AppSettings {
  activePlatform: PlatformId;
  vehicleCost: VehicleCostConfig;
  goals: TargetGoals;
}

export interface RideInput {
  fare: number;
  tripDistanceKm: number;
  pickupDistanceKm?: number;
  tripDurationMin: number;
  pickupDurationMin?: number;
}

export interface VehicleCostBreakdown {
  fuelCostPerKm: number;
  maintenanceCostPerKm: number;
  totalCostPerKm: number;
}

export interface RideEvaluation {
  totalDistanceKm: number;
  totalDurationMin: number;
  fuelCostPerKm: number;
  maintenanceCostPerKm: number;
  costPerKm: number;
  estimatedCost: number;
  grossFare: number;
  netProfit: number;
  grossPerKm: number;
  netPerKm: number;
  grossPerHour: number;
  netPerHour: number;
  evaluatedPerKm: number;
  evaluatedPerHour: number;
  meetsKmGoal: boolean;
  meetsHourGoal: boolean;
  verdict: Verdict;
  verdictTitle: string;
  verdictReason: string;
}

export interface SavedSimulation {
  id: string;
  createdAt: string;
  platform: PlatformId;
  evaluationMode: EvaluationMode;
  input: RideInput;
  result: RideEvaluation;
}
