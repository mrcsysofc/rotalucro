import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useMemo, useState } from 'react';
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
  evaluateRide,
  formatCurrency,
  formatNumber,
  parseLocaleNumber,
} from '@/src/domain/calculator';
import { getPlatformInfo } from '@/src/domain/platforms';
import { EvaluationMode } from '@/src/domain/types';
import { useAppState } from '@/src/state/AppContext';
import { getVerdictStyle, Palette } from '@/src/theme/theme';

export default function SimulatorScreen() {
  const { settings, updateSettings, addSimulation } = useAppState();

  const [fareText, setFareText] = useState('');
  const [tripKmText, setTripKmText] = useState('');
  const [tripMinText, setTripMinText] = useState('');
  const [includePickup, setIncludePickup] = useState(false);
  const [pickupKmText, setPickupKmText] = useState('');
  const [pickupMinText, setPickupMinText] = useState('');
  const [justSaved, setJustSaved] = useState(false);

  const platformInfo = getPlatformInfo(settings.activePlatform);
  const costBreakdown = useMemo(
    () => calculateVehicleCostPerKm(settings.vehicleCost),
    [settings.vehicleCost]
  );

  const rideInput = useMemo(
    () => ({
      fare: parseLocaleNumber(fareText),
      tripDistanceKm: parseLocaleNumber(tripKmText),
      tripDurationMin: parseLocaleNumber(tripMinText),
      pickupDistanceKm: includePickup ? parseLocaleNumber(pickupKmText) : 0,
      pickupDurationMin: includePickup ? parseLocaleNumber(pickupMinText) : 0,
    }),
    [fareText, tripKmText, tripMinText, includePickup, pickupKmText, pickupMinText]
  );

  const evaluation = useMemo(
    () => evaluateRide(rideInput, settings),
    [rideInput, settings]
  );

  const isNetMode = settings.goals.evaluationMode === 'net';

  const setEvaluationMode = (mode: EvaluationMode) => {
    updateSettings((prev) => ({
      ...prev,
      goals: {
        ...prev.goals,
        evaluationMode: mode,
      },
    }));
  };

  const handleClear = () => {
    setFareText('');
    setTripKmText('');
    setTripMinText('');
    setPickupKmText('');
    setPickupMinText('');
    setJustSaved(false);
  };

  const handleSave = () => {
    if (!evaluation) return;
    addSimulation(rideInput, evaluation);
    setJustSaved(true);
    setTimeout(() => setJustSaved(false), 2000);
  };

  const applyQuickExample = (fare: string, km: string, min: string) => {
    setFareText(fare);
    setTripKmText(km);
    setTripMinText(min);
    setIncludePickup(false);
    setPickupKmText('');
    setPickupMinText('');
    setJustSaved(false);
  };

  const verdictStyle = evaluation ? getVerdictStyle(evaluation.verdict) : null;

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {/* Top bar: Platform + Cost/km shortcut + Net/Gross switch */}
        <View style={styles.topStrip}>
          <View style={styles.badgesRow}>
            <View style={styles.platformBadge}>
              <View style={styles.platformDot} />
              <Text style={styles.platformText}>{platformInfo.name}</Text>
            </View>
            <Pressable
              style={styles.costPill}
              onPress={() => router.push('/(tabs)/vehicle')}>
              <Text style={styles.costPillText}>
                Custo: {formatCurrency(costBreakdown.totalCostPerKm)}/km
              </Text>
            </Pressable>
          </View>

          <View style={styles.segmented}>
            <Pressable
              style={[styles.segmentBtn, isNetMode && styles.segmentBtnActive]}
              onPress={() => setEvaluationMode('net')}>
              <Text style={[styles.segmentText, isNetMode && styles.segmentTextActive]}>
                Líquido
              </Text>
            </Pressable>
            <Pressable
              style={[styles.segmentBtn, !isNetMode && styles.segmentBtnActive]}
              onPress={() => setEvaluationMode('gross')}>
              <Text style={[styles.segmentText, !isNetMode && styles.segmentTextActive]}>
                Bruto
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Ride Input Card */}
        <View style={styles.card}>
          <NumericField
            label="Valor da corrida"
            value={fareText}
            onChangeText={(t) => {
              setFareText(t);
              setJustSaved(false);
            }}
            placeholder="0,00"
            prefix="R$"
            large
            testID="input-fare"
          />

          <View style={styles.row}>
            <NumericField
              label="Distância"
              value={tripKmText}
              onChangeText={(t) => {
                setTripKmText(t);
                setJustSaved(false);
              }}
              placeholder="0,0"
              suffix="km"
              testID="input-trip-km"
            />
            <NumericField
              label="Tempo estimado"
              value={tripMinText}
              onChangeText={(t) => {
                setTripMinText(t);
                setJustSaved(false);
              }}
              placeholder="0"
              suffix="min"
              testID="input-trip-min"
            />
          </View>

          <Pressable
            style={styles.pickupToggle}
            onPress={() => setIncludePickup((v) => !v)}>
            <Text style={styles.pickupToggleText}>
              {includePickup
                ? '− Ocultar deslocamento até embarque'
                : '+ Somar deslocamento até embarque'}
            </Text>
          </Pressable>

          {includePickup ? (
            <View style={styles.row}>
              <NumericField
                label="Até embarque (km)"
                value={pickupKmText}
                onChangeText={(t) => {
                  setPickupKmText(t);
                  setJustSaved(false);
                }}
                placeholder="0,0"
                suffix="km"
              />
              <NumericField
                label="Até embarque (min)"
                value={pickupMinText}
                onChangeText={(t) => {
                  setPickupMinText(t);
                  setJustSaved(false);
                }}
                placeholder="0"
                suffix="min"
              />
            </View>
          ) : null}
        </View>

        {/* Verdict & Metrics Card */}
        {evaluation && verdictStyle ? (
          <View style={styles.resultSection}>
            <View
              style={[
                styles.verdictBanner,
                {
                  backgroundColor: verdictStyle.bg,
                  borderColor: verdictStyle.border,
                },
              ]}>
              <SymbolView
                name={
                  evaluation.verdict === 'accept'
                    ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                    : evaluation.verdict === 'consider'
                    ? { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }
                    : { ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }
                }
                size={34}
                tintColor={verdictStyle.color}
              />
              <View style={styles.verdictTextWrap}>
                <Text style={[styles.verdictTitle, { color: verdictStyle.color }]}>
                  {evaluation.verdictTitle}
                </Text>
                <Text style={styles.verdictReason}>{evaluation.verdictReason}</Text>
              </View>
            </View>

            {/* Primary KPIs: R$/km and R$/hora */}
            <View style={styles.kpiRow}>
              <View style={styles.kpiCard}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabel}>
                    {isNetMode ? 'Líquido / km' : 'Bruto / km'}
                  </Text>
                  <Text
                    style={[
                      styles.goalBadge,
                      { color: evaluation.meetsKmGoal ? Palette.accept : Palette.reject },
                    ]}>
                    {evaluation.meetsKmGoal ? '✓' : '✕'} meta {formatCurrency(settings.goals.minPerKm)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: evaluation.meetsKmGoal ? Palette.accept : Palette.text },
                  ]}>
                  {formatCurrency(evaluation.evaluatedPerKm)}
                </Text>
                <Text style={styles.kpiSub}>
                  {isNetMode
                    ? `Bruto: ${formatCurrency(evaluation.grossPerKm)}/km`
                    : `Líquido: ${formatCurrency(evaluation.netPerKm)}/km`}
                </Text>
              </View>

              <View style={styles.kpiCard}>
                <View style={styles.kpiHeader}>
                  <Text style={styles.kpiLabel}>
                    {isNetMode ? 'Líquido / hora' : 'Bruto / hora'}
                  </Text>
                  <Text
                    style={[
                      styles.goalBadge,
                      { color: evaluation.meetsHourGoal ? Palette.accept : Palette.reject },
                    ]}>
                    {evaluation.meetsHourGoal ? '✓' : '✕'} meta {formatCurrency(settings.goals.minPerHour)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: evaluation.meetsHourGoal ? Palette.accept : Palette.text },
                  ]}>
                  {formatCurrency(evaluation.evaluatedPerHour)}
                </Text>
                <Text style={styles.kpiSub}>
                  {isNetMode
                    ? `Bruto: ${formatCurrency(evaluation.grossPerHour)}/h`
                    : `Líquido: ${formatCurrency(evaluation.netPerHour)}/h`}
                </Text>
              </View>
            </View>

            {/* Financial Breakdown */}
            <View style={styles.breakdownCard}>
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>Valor bruto</Text>
                <Text style={styles.breakdownValue}>{formatCurrency(evaluation.grossFare)}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>
                  Custo ({formatNumber(evaluation.totalDistanceKm, 1)} km)
                </Text>
                <Text style={[styles.breakdownValue, { color: Palette.consider }]}>
                  -{formatCurrency(evaluation.estimatedCost)}
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.breakdownItem}>
                <Text style={styles.breakdownLabel}>Lucro no bolso</Text>
                <Text
                  style={[
                    styles.breakdownValue,
                    {
                      color:
                        evaluation.netProfit > 0 ? Palette.accept : Palette.reject,
                    },
                  ]}>
                  {formatCurrency(evaluation.netProfit)}
                </Text>
              </View>
            </View>

            {/* Actions */}
            <View style={styles.actionsRow}>
              <Pressable
                style={[styles.primaryBtn, justSaved && styles.primaryBtnSaved]}
                onPress={handleSave}>
                <Text style={styles.primaryBtnText}>
                  {justSaved ? 'Salvo no histórico ✓' : 'Salvar simulação'}
                </Text>
              </Pressable>
              <Pressable style={styles.secondaryBtn} onPress={handleClear}>
                <Text style={styles.secondaryBtnText}>Limpar</Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>Digite a oferta da corrida acima</Text>
            <Text style={styles.emptySubtitle}>
              O semáforo calcula na hora seu ganho {isNetMode ? 'líquido' : 'bruto'} por km e por
              hora com base nas suas metas ({formatCurrency(settings.goals.minPerKm)}/km e{' '}
              {formatCurrency(settings.goals.minPerHour)}/h).
            </Text>

            <Text style={styles.examplesLabel}>Testar com um exemplo rápido:</Text>
            <View style={styles.examplesRow}>
              <Pressable
                style={styles.exampleChip}
                onPress={() => applyQuickExample('24,50', '9', '18')}>
                <Text style={styles.exampleChipText}>R$ 24,50 • 9 km • 18 min</Text>
              </Pressable>
              <Pressable
                style={styles.exampleChip}
                onPress={() => applyQuickExample('11,90', '12', '32')}>
                <Text style={styles.exampleChipText}>R$ 11,90 • 12 km • 32 min</Text>
              </Pressable>
            </View>
          </View>
        )}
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
    paddingBottom: 36,
    gap: 14,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  topStrip: {
    gap: 10,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  platformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surfaceElevated,
    borderColor: Palette.border,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    gap: 8,
  },
  platformDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Palette.accent,
  },
  platformText: {
    color: Palette.text,
    fontSize: 13,
    fontWeight: '700',
  },
  costPill: {
    backgroundColor: Palette.surfaceElevated,
    borderColor: Palette.border,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  costPillText: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  segmented: {
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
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
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  pickupToggle: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  pickupToggleText: {
    color: Palette.info,
    fontSize: 13,
    fontWeight: '600',
  },
  resultSection: {
    gap: 12,
  },
  verdictBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    gap: 14,
  },
  verdictTextWrap: {
    flex: 1,
    gap: 3,
  },
  verdictTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  verdictReason: {
    color: Palette.text,
    fontSize: 13,
    lineHeight: 18,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 14,
    gap: 6,
  },
  kpiHeader: {
    gap: 2,
  },
  kpiLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  goalBadge: {
    fontSize: 11,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '800',
  },
  kpiSub: {
    color: Palette.textMuted,
    fontSize: 12,
  },
  breakdownCard: {
    flexDirection: 'row',
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  breakdownItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  divider: {
    width: 1,
    height: 32,
    backgroundColor: Palette.border,
  },
  breakdownLabel: {
    color: Palette.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  breakdownValue: {
    color: Palette.text,
    fontSize: 15,
    fontWeight: '800',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 2,
  },
  primaryBtn: {
    flex: 2,
    backgroundColor: Palette.accent,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryBtnSaved: {
    backgroundColor: '#16A34A',
  },
  primaryBtnText: {
    color: '#062011',
    fontSize: 15,
    fontWeight: '800',
  },
  secondaryBtn: {
    flex: 1,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: Palette.text,
    fontSize: 15,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 18,
    gap: 10,
  },
  emptyTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  examplesLabel: {
    color: Palette.textMuted,
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
  examplesRow: {
    gap: 8,
  },
  exampleChip: {
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
  },
  exampleChipText: {
    color: Palette.info,
    fontSize: 13,
    fontWeight: '600',
  },
});
