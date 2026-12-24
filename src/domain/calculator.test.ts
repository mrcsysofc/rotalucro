import { describe, expect, it } from 'vitest';
import {
  calculateVehicleCostPerKm,
  evaluateRide,
  formatCurrency,
  parseLocaleNumber,
  summarizeSimulations,
} from './calculator';
import { DEFAULT_SETTINGS } from './platforms';
import { AppSettings, SavedSimulation } from './types';

describe('parseLocaleNumber & formatCurrency', () => {
  it('parses Brazilian and standard decimal strings', () => {
    expect(parseLocaleNumber('24,50')).toBeCloseTo(24.5);
    expect(parseLocaleNumber('1.250,75')).toBeCloseTo(1250.75);
    expect(parseLocaleNumber('12.4')).toBeCloseTo(12.4);
    expect(parseLocaleNumber('R$ 18,90')).toBeCloseTo(18.9);
    expect(parseLocaleNumber('')).toBe(0);
  });

  it('formats positive and negative BRL values', () => {
    expect(formatCurrency(24.5)).toBe('R$ 24,50');
    expect(formatCurrency(1250.75)).toBe('R$ 1.250,75');
    expect(formatCurrency(-4.2)).toBe('-R$ 4,20');
  });
});

describe('calculateVehicleCostPerKm', () => {
  it('calculates automatic fuel + maintenance cost per km', () => {
    const breakdown = calculateVehicleCostPerKm({
      mode: 'auto',
      fuelType: 'gasoline',
      fuelPrice: 6.0,
      consumptionKmPerUnit: 10,
      maintenancePerKm: 0.25,
      manualCostPerKm: 1.0,
    });
    expect(breakdown.fuelCostPerKm).toBeCloseTo(0.6);
    expect(breakdown.maintenanceCostPerKm).toBeCloseTo(0.25);
    expect(breakdown.totalCostPerKm).toBeCloseTo(0.85);
  });

  it('uses manual cost per km when mode is manual', () => {
    const breakdown = calculateVehicleCostPerKm({
      ...DEFAULT_SETTINGS.vehicleCost,
      mode: 'manual',
      manualCostPerKm: 0.95,
    });
    expect(breakdown.totalCostPerKm).toBeCloseTo(0.95);
  });
});

describe('evaluateRide', () => {
  const baseSettings: AppSettings = {
    activePlatform: 'uber',
    vehicleCost: {
      mode: 'manual',
      fuelType: 'gasoline',
      fuelPrice: 6.0,
      consumptionKmPerUnit: 10,
      maintenancePerKm: 0.2,
      manualCostPerKm: 0.8,
    },
    goals: {
      evaluationMode: 'net',
      minPerKm: 1.5,
      minPerHour: 30,
      cautionTolerancePercent: 15,
    },
  };

  it('returns null for incomplete inputs', () => {
    expect(evaluateRide({ fare: 0, tripDistanceKm: 5, tripDurationMin: 10 }, baseSettings)).toBeNull();
    expect(evaluateRide({ fare: 20, tripDistanceKm: 0, tripDurationMin: 10 }, baseSettings)).toBeNull();
    expect(evaluateRide({ fare: 20, tripDistanceKm: 5, tripDurationMin: 0 }, baseSettings)).toBeNull();
  });

  it('returns ACCEPT when both net/km and net/hour meet goals (including pickup distance/time)', () => {
    // Total: 10 km, 20 min (1/3 h). Cost: R$ 8,00. Fare: R$ 25,00 -> Net: R$ 17,00 -> R$ 1,70/km, R$ 51,00/h
    const result = evaluateRide(
      {
        fare: 25,
        tripDistanceKm: 8,
        pickupDistanceKm: 2,
        tripDurationMin: 15,
        pickupDurationMin: 5,
      },
      baseSettings
    );

    expect(result).not.toBeNull();
    expect(result!.totalDistanceKm).toBe(10);
    expect(result!.totalDurationMin).toBe(20);
    expect(result!.estimatedCost).toBeCloseTo(8);
    expect(result!.netProfit).toBeCloseTo(17);
    expect(result!.netPerKm).toBeCloseTo(1.7);
    expect(result!.netPerHour).toBeCloseTo(51);
    expect(result!.verdict).toBe('accept');
  });

  it('returns CONSIDER when one metric meets the goal and the other does not', () => {
    // 10 km, 60 min. Fare: R$ 25 -> Net: R$ 17 -> R$ 1,70/km (OK), R$ 17,00/h (low)
    const result = evaluateRide(
      { fare: 25, tripDistanceKm: 10, tripDurationMin: 60 },
      baseSettings
    );

    expect(result!.meetsKmGoal).toBe(true);
    expect(result!.meetsHourGoal).toBe(false);
    expect(result!.verdict).toBe('consider');
  });

  it('returns REJECT when net profit is negative even in gross mode', () => {
    const grossSettings: AppSettings = {
      ...baseSettings,
      goals: { ...baseSettings.goals, evaluationMode: 'gross', minPerKm: 0.5, minPerHour: 10 },
    };
    // 10 km * R$ 0.80 = R$ 8 cost, fare = R$ 7 -> net loss
    const result = evaluateRide(
      { fare: 7, tripDistanceKm: 10, tripDurationMin: 15 },
      grossSettings
    );

    expect(result!.netProfit).toBeLessThan(0);
    expect(result!.verdict).toBe('reject');
  });

  it('switches evaluation metric to gross when evaluationMode is gross', () => {
    const grossSettings: AppSettings = {
      ...baseSettings,
      goals: { ...baseSettings.goals, evaluationMode: 'gross', minPerKm: 2.0, minPerHour: 40 },
    };
    // 10 km, 30 min, fare R$ 22 -> gross/km = 2.2 (>=2), gross/h = 44 (>=40), net = 14 (>0) -> ACCEPT
    const result = evaluateRide(
      { fare: 22, tripDistanceKm: 10, tripDurationMin: 30 },
      grossSettings
    );

    expect(result!.evaluatedPerKm).toBeCloseTo(2.2);
    expect(result!.evaluatedPerHour).toBeCloseTo(44);
    expect(result!.verdict).toBe('accept');
  });
});

describe('summarizeSimulations', () => {
  it('computes verdict counts and averages', () => {
    const good = evaluateRide(
      { fare: 25, tripDistanceKm: 10, tripDurationMin: 20 },
      DEFAULT_SETTINGS
    )!;
    const bad = evaluateRide(
      { fare: 10, tripDistanceKm: 10, tripDurationMin: 30 },
      DEFAULT_SETTINGS
    )!;

    const list: SavedSimulation[] = [
      {
        id: '1',
        createdAt: new Date().toISOString(),
        platform: 'uber',
        evaluationMode: 'net',
        input: { fare: 25, tripDistanceKm: 10, tripDurationMin: 20 },
        result: good,
      },
      {
        id: '2',
        createdAt: new Date().toISOString(),
        platform: 'uber',
        evaluationMode: 'net',
        input: { fare: 10, tripDistanceKm: 10, tripDurationMin: 30 },
        result: bad,
      },
    ];

    const summary = summarizeSimulations(list);
    expect(summary.totalCount).toBe(2);
    expect(summary.acceptCount).toBe(1);
    expect(summary.rejectCount).toBe(1);
    expect(summary.totalNetProfit).toBeCloseTo(good.netProfit + bad.netProfit);
  });
});
