import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { NumericField } from '@/src/components/NumericField';
import {
  calculateVehicleCostPerKm,
  formatCurrency,
  formatNumber,
  parseLocaleNumber,
} from '@/src/domain/calculator';
import { FUEL_TYPES, PLATFORMS } from '@/src/domain/platforms';
import { CostMode, EvaluationMode, FuelType } from '@/src/domain/types';
import { useAppState } from '@/src/state/AppContext';
import { Palette } from '@/src/theme/theme';

const FUEL_LIST: FuelType[] = ['gasoline', 'ethanol', 'gnv', 'electric'];

export default function VehicleSettingsScreen() {
  const { isLoaded, settings, updateSettings, resetSettings } = useAppState();

  const [fuelPriceText, setFuelPriceText] = useState(
    formatNumber(settings.vehicleCost.fuelPrice, 2)
  );
  const [consumptionText, setConsumptionText] = useState(
    formatNumber(settings.vehicleCost.consumptionKmPerUnit, 1)
  );
  const [maintenanceText, setMaintenanceText] = useState(
    formatNumber(settings.vehicleCost.maintenancePerKm, 2)
  );
  const [manualCostText, setManualCostText] = useState(
    formatNumber(settings.vehicleCost.manualCostPerKm, 2)
  );
  const [minPerKmText, setMinPerKmText] = useState(
    formatNumber(settings.goals.minPerKm, 2)
  );
  const [minPerHourText, setMinPerHourText] = useState(
    formatNumber(settings.goals.minPerHour, 2)
  );

  // Sync local text fields when settings are loaded from AsyncStorage or mode/fuel changes
  useEffect(() => {
    setFuelPriceText(formatNumber(settings.vehicleCost.fuelPrice, 2));
    setConsumptionText(formatNumber(settings.vehicleCost.consumptionKmPerUnit, 1));
    setMaintenanceText(formatNumber(settings.vehicleCost.maintenancePerKm, 2));
    setManualCostText(formatNumber(settings.vehicleCost.manualCostPerKm, 2));
    setMinPerKmText(formatNumber(settings.goals.minPerKm, 2));
    setMinPerHourText(formatNumber(settings.goals.minPerHour, 2));
  }, [
    isLoaded,
    settings.vehicleCost.fuelType,
    settings.vehicleCost.mode,
    settings.goals.evaluationMode,
  ]);

  const fuelInfo = FUEL_TYPES[settings.vehicleCost.fuelType];
  const costBreakdown = useMemo(
    () => calculateVehicleCostPerKm(settings.vehicleCost),
    [settings.vehicleCost]
  );

  const handleSelectFuel = (fuelType: FuelType) => {
    const preset = FUEL_TYPES[fuelType];
    setFuelPriceText(formatNumber(preset.defaultPrice, 2));
    setConsumptionText(formatNumber(preset.defaultConsumption, 1));
    updateSettings((prev) => ({
      ...prev,
      vehicleCost: {
        ...prev.vehicleCost,
        fuelType,
        fuelPrice: preset.defaultPrice,
        consumptionKmPerUnit: preset.defaultConsumption,
      },
    }));
  };

  const handleCostMode = (mode: CostMode) => {
    updateSettings((prev) => ({
      ...prev,
      vehicleCost: { ...prev.vehicleCost, mode },
    }));
  };

  const handleEvalMode = (evaluationMode: EvaluationMode) => {
    updateSettings((prev) => ({
      ...prev,
      goals: { ...prev.goals, evaluationMode },
    }));
  };

  const handleReset = () => {
    resetSettings();
    const defaultFuel = FUEL_TYPES.gasoline;
    setFuelPriceText(formatNumber(defaultFuel.defaultPrice, 2));
    setConsumptionText(formatNumber(defaultFuel.defaultConsumption, 1));
    setMaintenanceText('0,25');
    setManualCostText('0,80');
    setMinPerKmText('1,50');
    setMinPerHourText('30,00');
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {/* Platform section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Plataforma</Text>
          <View style={styles.chipsRow}>
            {PLATFORMS.map((platform) => {
              const active = settings.activePlatform === platform.id;
              return (
                <Pressable
                  key={platform.id}
                  disabled={!platform.available}
                  onPress={() =>
                    updateSettings((prev) => ({ ...prev, activePlatform: platform.id }))
                  }
                  style={[
                    styles.pill,
                    active && styles.pillActive,
                    !platform.available && styles.pillDisabled,
                  ]}>
                  <Text
                    style={[
                      styles.pillText,
                      active && styles.pillTextActive,
                      !platform.available && styles.pillTextDisabled,
                    ]}>
                    {platform.name}
                    {!platform.available ? ' (em breve)' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Goals section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Metas do Semáforo</Text>
          <Text style={styles.sectionHint}>
            Escolha se o sinal verde avalia o ganho líquido (já descontando custo/km) ou bruto.
          </Text>

          <View style={styles.segmented}>
            <Pressable
              style={[
                styles.segmentBtn,
                settings.goals.evaluationMode === 'net' && styles.segmentBtnActive,
              ]}
              onPress={() => handleEvalMode('net')}>
              <Text
                style={[
                  styles.segmentText,
                  settings.goals.evaluationMode === 'net' && styles.segmentTextActive,
                ]}>
                Líquido (padrão)
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.segmentBtn,
                settings.goals.evaluationMode === 'gross' && styles.segmentBtnActive,
              ]}
              onPress={() => handleEvalMode('gross')}>
              <Text
                style={[
                  styles.segmentText,
                  settings.goals.evaluationMode === 'gross' && styles.segmentTextActive,
                ]}>
                Bruto
              </Text>
            </Pressable>
          </View>

          <View style={styles.row}>
            <NumericField
              label="Meta mínima / km"
              value={minPerKmText}
              onChangeText={(text) => {
                setMinPerKmText(text);
                updateSettings((prev) => ({
                  ...prev,
                  goals: { ...prev.goals, minPerKm: parseLocaleNumber(text) },
                }));
              }}
              prefix="R$"
              placeholder="1,50"
            />
            <NumericField
              label="Meta mínima / hora"
              value={minPerHourText}
              onChangeText={(text) => {
                setMinPerHourText(text);
                updateSettings((prev) => ({
                  ...prev,
                  goals: { ...prev.goals, minPerHour: parseLocaleNumber(text) },
                }));
              }}
              prefix="R$"
              placeholder="30,00"
            />
          </View>
        </View>

        {/* Vehicle Cost section */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Custo do Veículo por km</Text>

          <View style={styles.segmented}>
            <Pressable
              style={[
                styles.segmentBtn,
                settings.vehicleCost.mode === 'auto' && styles.segmentBtnActive,
              ]}
              onPress={() => handleCostMode('auto')}>
              <Text
                style={[
                  styles.segmentText,
                  settings.vehicleCost.mode === 'auto' && styles.segmentTextActive,
                ]}>
                Automático
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.segmentBtn,
                settings.vehicleCost.mode === 'manual' && styles.segmentBtnActive,
              ]}
              onPress={() => handleCostMode('manual')}>
              <Text
                style={[
                  styles.segmentText,
                  settings.vehicleCost.mode === 'manual' && styles.segmentTextActive,
                ]}>
                Manual
              </Text>
            </Pressable>
          </View>

          {settings.vehicleCost.mode === 'auto' ? (
            <>
              <View style={styles.chipsRow}>
                {FUEL_LIST.map((ft) => {
                  const active = settings.vehicleCost.fuelType === ft;
                  return (
                    <Pressable
                      key={ft}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => handleSelectFuel(ft)}>
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>
                        {FUEL_TYPES[ft].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.row}>
                <NumericField
                  label={`Preço (${fuelInfo.unitLabel})`}
                  value={fuelPriceText}
                  onChangeText={(text) => {
                    setFuelPriceText(text);
                    updateSettings((prev) => ({
                      ...prev,
                      vehicleCost: {
                        ...prev.vehicleCost,
                        fuelPrice: parseLocaleNumber(text),
                      },
                    }));
                  }}
                  prefix="R$"
                  placeholder="6,10"
                />
                <NumericField
                  label={`Consumo (${fuelInfo.consumptionLabel})`}
                  value={consumptionText}
                  onChangeText={(text) => {
                    setConsumptionText(text);
                    updateSettings((prev) => ({
                      ...prev,
                      vehicleCost: {
                        ...prev.vehicleCost,
                        consumptionKmPerUnit: parseLocaleNumber(text),
                      },
                    }));
                  }}
                  suffix={fuelInfo.consumptionLabel}
                  placeholder="11,0"
                />
              </View>

              <NumericField
                label="Reserva de manutenção, pneus e óleo (por km)"
                value={maintenanceText}
                onChangeText={(text) => {
                  setMaintenanceText(text);
                  updateSettings((prev) => ({
                    ...prev,
                    vehicleCost: {
                      ...prev.vehicleCost,
                      maintenancePerKm: parseLocaleNumber(text),
                    },
                  }));
                }}
                prefix="R$"
                suffix="/km"
                helperText="Sugestão comum para carros populares: R$ 0,20 a R$ 0,35 por km."
              />
            </>
          ) : (
            <NumericField
              label="Custo total estimado por km"
              value={manualCostText}
              onChangeText={(text) => {
                setManualCostText(text);
                updateSettings((prev) => ({
                  ...prev,
                  vehicleCost: {
                    ...prev.vehicleCost,
                    manualCostPerKm: parseLocaleNumber(text),
                  },
                }));
              }}
              prefix="R$"
              suffix="/km"
              helperText="Inclua combustível, manutenção e aluguel/depreciação no valor por km."
            />
          )}

          {/* Live cost summary box */}
          <View style={styles.costSummary}>
            <Text style={styles.costSummaryLabel}>Custo total calculado</Text>
            <Text style={styles.costSummaryValue}>
              {formatCurrency(costBreakdown.totalCostPerKm)} / km
            </Text>
            {settings.vehicleCost.mode === 'auto' ? (
              <Text style={styles.costSummaryDetail}>
                Combustível: {formatCurrency(costBreakdown.fuelCostPerKm)}/km • Manutenção:{' '}
                {formatCurrency(costBreakdown.maintenanceCostPerKm)}/km
              </Text>
            ) : null}
          </View>
        </View>

        <Pressable style={styles.resetBtn} onPress={handleReset}>
          <Text style={styles.resetBtnText}>Restaurar valores padrão</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  scroll: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 12,
  },
  sectionTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionHint: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  pillActive: {
    backgroundColor: Palette.accentMuted,
    borderColor: Palette.accent,
  },
  pillDisabled: {
    opacity: 0.5,
  },
  pillText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  pillTextActive: {
    color: Palette.accent,
  },
  pillTextDisabled: {
    color: Palette.textMuted,
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: Palette.bg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.accent,
  },
  segmentText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: Palette.accent,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  costSummary: {
    backgroundColor: Palette.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 14,
    gap: 4,
    marginTop: 4,
  },
  costSummaryLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  costSummaryValue: {
    color: Palette.accent,
    fontSize: 22,
    fontWeight: '800',
  },
  costSummaryDetail: {
    color: Palette.textMuted,
    fontSize: 12,
  },
  resetBtn: {
    alignSelf: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  resetBtnText: {
    color: Palette.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});
