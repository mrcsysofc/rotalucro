import {
  AppSettings,
  RideEvaluation,
  RideInput,
  SavedSimulation,
  VehicleCostBreakdown,
  VehicleCostConfig,
  Verdict,
} from './types';

/**
 * Converte entradas numéricas em formato brasileiro ("18,50", "1.200,50") ou ponto ("18.50") para number.
 */
export function parseLocaleNumber(raw: string): number {
  const cleaned = raw.replace(/[^\d,.-]/g, '').trim();
  if (!cleaned) return 0;

  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  let normalized = cleaned;
  if (hasComma && hasDot) {
    // Ex.: "1.234,56" -> "1234.56" ou "1,234.56" -> "1234.56"
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    normalized = cleaned.replace(',', '.');
  }

  const value = Number.parseFloat(normalized);
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

export function formatNumber(value: number, decimals = 2): string {
  if (!Number.isFinite(value)) return '0,00';
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return decPart !== undefined ? `${formattedInt},${decPart}` : formattedInt;
}

export function formatCurrency(value: number): string {
  if (!Number.isFinite(value)) return 'R$ 0,00';
  const isNegative = value < 0;
  const formatted = formatNumber(Math.abs(value), 2);
  return isNegative ? `-R$ ${formatted}` : `R$ ${formatted}`;
}

export function calculateVehicleCostPerKm(config: VehicleCostConfig): VehicleCostBreakdown {
  if (config.mode === 'manual') {
    const manual = Math.max(0, config.manualCostPerKm || 0);
    return {
      fuelCostPerKm: 0,
      maintenanceCostPerKm: 0,
      totalCostPerKm: manual,
    };
  }

  const price = Math.max(0, config.fuelPrice || 0);
  const consumption = Math.max(0, config.consumptionKmPerUnit || 0);
  const maintenance = Math.max(0, config.maintenancePerKm || 0);

  const fuelCostPerKm = consumption > 0 ? price / consumption : 0;
  return {
    fuelCostPerKm,
    maintenanceCostPerKm: maintenance,
    totalCostPerKm: fuelCostPerKm + maintenance,
  };
}

export function evaluateRide(
  input: RideInput,
  settings: AppSettings
): RideEvaluation | null {
  const grossFare = Math.max(0, input.fare || 0);
  const tripDistance = Math.max(0, input.tripDistanceKm || 0);
  const pickupDistance = Math.max(0, input.pickupDistanceKm || 0);
  const tripDuration = Math.max(0, input.tripDurationMin || 0);
  const pickupDuration = Math.max(0, input.pickupDurationMin || 0);

  const totalDistanceKm = tripDistance + pickupDistance;
  const totalDurationMin = tripDuration + pickupDuration;

  if (grossFare <= 0 || totalDistanceKm <= 0 || totalDurationMin <= 0) {
    return null;
  }

  const costBreakdown = calculateVehicleCostPerKm(settings.vehicleCost);
  const estimatedCost = totalDistanceKm * costBreakdown.totalCostPerKm;
  const netProfit = grossFare - estimatedCost;

  const totalHours = totalDurationMin / 60;
  const grossPerKm = grossFare / totalDistanceKm;
  const netPerKm = netProfit / totalDistanceKm;
  const grossPerHour = grossFare / totalHours;
  const netPerHour = netProfit / totalHours;

  const isNetMode = settings.goals.evaluationMode === 'net';
  const evaluatedPerKm = isNetMode ? netPerKm : grossPerKm;
  const evaluatedPerHour = isNetMode ? netPerHour : grossPerHour;

  const minPerKm = Math.max(0, settings.goals.minPerKm || 0);
  const minPerHour = Math.max(0, settings.goals.minPerHour || 0);
  const toleranceFactor = 1 - Math.min(Math.max(settings.goals.cautionTolerancePercent || 0, 0), 50) / 100;

  const meetsKmGoal = evaluatedPerKm >= minPerKm;
  const meetsHourGoal = evaluatedPerHour >= minPerHour;
  const closeToKmGoal = evaluatedPerKm >= minPerKm * toleranceFactor;
  const closeToHourGoal = evaluatedPerHour >= minPerHour * toleranceFactor;

  let verdict: Verdict;
  let verdictTitle: string;
  let verdictReason: string;

  if (netProfit <= 0) {
    verdict = 'reject';
    verdictTitle = 'RECUSAR';
    verdictReason = 'Custo estimado supera o valor da corrida (prejuízo).';
  } else if (meetsKmGoal && meetsHourGoal) {
    verdict = 'accept';
    verdictTitle = 'ACEITAR';
    verdictReason = isNetMode
      ? 'Bateu suas metas líquidas de R$/km e R$/hora.'
      : 'Bateu suas metas brutas de R$/km e R$/hora.';
  } else if (meetsKmGoal && !meetsHourGoal) {
    verdict = 'consider';
    verdictTitle = 'AVALIAR';
    verdictReason = 'Bom R$/km, mas o R$/hora ficou abaixo da meta.';
  } else if (!meetsKmGoal && meetsHourGoal) {
    verdict = 'consider';
    verdictTitle = 'AVALIAR';
    verdictReason = 'Bom R$/hora, mas o R$/km ficou abaixo da meta.';
  } else if (closeToKmGoal && closeToHourGoal) {
    verdict = 'consider';
    verdictTitle = 'AVALIAR';
    verdictReason = 'Quase na meta — avalie trânsito e região de destino.';
  } else {
    verdict = 'reject';
    verdictTitle = 'RECUSAR';
    verdictReason = 'Ficou abaixo das suas metas de R$/km e R$/hora.';
  }

  return {
    totalDistanceKm,
    totalDurationMin,
    fuelCostPerKm: costBreakdown.fuelCostPerKm,
    maintenanceCostPerKm: costBreakdown.maintenanceCostPerKm,
    costPerKm: costBreakdown.totalCostPerKm,
    estimatedCost,
    grossFare,
    netProfit,
    grossPerKm,
    netPerKm,
    grossPerHour,
    netPerHour,
    evaluatedPerKm,
    evaluatedPerHour,
    meetsKmGoal,
    meetsHourGoal,
    verdict,
    verdictTitle,
    verdictReason,
  };
}

export interface SimulationSummary {
  totalCount: number;
  acceptCount: number;
  considerCount: number;
  rejectCount: number;
  avgNetPerKm: number;
  avgNetPerHour: number;
  totalNetProfit: number;
}

export function summarizeSimulations(items: SavedSimulation[]): SimulationSummary {
  if (items.length === 0) {
    return {
      totalCount: 0,
      acceptCount: 0,
      considerCount: 0,
      rejectCount: 0,
      avgNetPerKm: 0,
      avgNetPerHour: 0,
      totalNetProfit: 0,
    };
  }

  let acceptCount = 0;
  let considerCount = 0;
  let rejectCount = 0;
  let sumNetPerKm = 0;
  let sumNetPerHour = 0;
  let totalNetProfit = 0;

  for (const item of items) {
    if (item.result.verdict === 'accept') acceptCount += 1;
    else if (item.result.verdict === 'consider') considerCount += 1;
    else rejectCount += 1;

    sumNetPerKm += item.result.netPerKm;
    sumNetPerHour += item.result.netPerHour;
    totalNetProfit += item.result.netProfit;
  }

  return {
    totalCount: items.length,
    acceptCount,
    considerCount,
    rejectCount,
    avgNetPerKm: sumNetPerKm / items.length,
    avgNetPerHour: sumNetPerHour / items.length,
    totalNetProfit,
  };
}
