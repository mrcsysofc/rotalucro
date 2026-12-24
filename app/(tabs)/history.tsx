import { SymbolView } from 'expo-symbols';
import React, { useMemo } from 'react';
import {
  Alert,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  formatCurrency,
  formatNumber,
  summarizeSimulations,
} from '@/src/domain/calculator';
import { getPlatformInfo } from '@/src/domain/platforms';
import { SavedSimulation } from '@/src/domain/types';
import { useAppState } from '@/src/state/AppContext';
import { getVerdictStyle, Palette } from '@/src/theme/theme';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} às ${hh}:${min}`;
}

export default function HistoryScreen() {
  const { history, deleteSimulation, clearHistory } = useAppState();
  const summary = useMemo(() => summarizeSimulations(history), [history]);

  const confirmClearAll = () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm('Apagar todo o histórico de simulações?')) {
        clearHistory();
      }
      return;
    }

    Alert.alert(
      'Limpar histórico',
      'Deseja apagar todas as simulações salvas?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Apagar', style: 'destructive', onPress: clearHistory },
      ]
    );
  };

  const renderItem = ({ item }: { item: SavedSimulation }) => {
    const verdictStyle = getVerdictStyle(item.result.verdict);
    const platform = getPlatformInfo(item.platform);

    return (
      <View style={styles.itemCard}>
        <View style={styles.itemTopRow}>
          <View style={styles.itemBadges}>
            <View
              style={[
                styles.verdictPill,
                { backgroundColor: verdictStyle.bg, borderColor: verdictStyle.border },
              ]}>
              <Text style={[styles.verdictPillText, { color: verdictStyle.color }]}>
                {item.result.verdictTitle}
              </Text>
            </View>
            <Text style={styles.metaText}>
              {platform.name} • {formatTimestamp(item.createdAt)}
            </Text>
          </View>
          <Pressable
            onPress={() => deleteSimulation(item.id)}
            hitSlop={10}
            accessibilityLabel="Excluir simulação">
            <SymbolView
              name={{ ios: 'trash', android: 'delete', web: 'delete' }}
              size={18}
              tintColor={Palette.textMuted}
            />
          </Pressable>
        </View>

        <View style={styles.itemMainRow}>
          <View>
            <Text style={styles.itemFare}>{formatCurrency(item.result.grossFare)}</Text>
            <Text style={styles.itemTripMeta}>
              {formatNumber(item.result.totalDistanceKm, 1)} km •{' '}
              {Math.round(item.result.totalDurationMin)} min
            </Text>
          </View>

          <View style={styles.itemMetrics}>
            <Text style={styles.itemMetricLine}>
              Líq: <Text style={styles.itemMetricStrong}>{formatCurrency(item.result.netPerKm)}/km</Text>
            </Text>
            <Text style={styles.itemMetricLine}>
              Hora: <Text style={styles.itemMetricStrong}>{formatCurrency(item.result.netPerHour)}/h</Text>
            </Text>
            <Text
              style={[
                styles.itemProfit,
                { color: item.result.netProfit > 0 ? Palette.accept : Palette.reject },
              ]}>
              Lucro {formatCurrency(item.result.netProfit)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <FlatList
        data={history}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          history.length > 0 ? (
            <View style={styles.summaryWrapper}>
              <View style={styles.summaryCard}>
                <View style={styles.summaryHeader}>
                  <Text style={styles.summaryTitle}>
                    Resumo ({summary.totalCount}{' '}
                    {summary.totalCount === 1 ? 'corrida' : 'corridas'})
                  </Text>
                  <Pressable onPress={confirmClearAll}>
                    <Text style={styles.clearLink}>Limpar tudo</Text>
                  </Pressable>
                </View>

                <View style={styles.countsRow}>
                  <View style={styles.countChip}>
                    <Text style={[styles.countNumber, { color: Palette.accept }]}>
                      {summary.acceptCount}
                    </Text>
                    <Text style={styles.countLabel}>Aceitar</Text>
                  </View>
                  <View style={styles.countChip}>
                    <Text style={[styles.countNumber, { color: Palette.consider }]}>
                      {summary.considerCount}
                    </Text>
                    <Text style={styles.countLabel}>Avaliar</Text>
                  </View>
                  <View style={styles.countChip}>
                    <Text style={[styles.countNumber, { color: Palette.reject }]}>
                      {summary.rejectCount}
                    </Text>
                    <Text style={styles.countLabel}>Recusar</Text>
                  </View>
                </View>

                <View style={styles.avgRow}>
                  <View style={styles.avgBox}>
                    <Text style={styles.avgLabel}>Média líq./km</Text>
                    <Text style={styles.avgValue}>{formatCurrency(summary.avgNetPerKm)}</Text>
                  </View>
                  <View style={styles.avgBox}>
                    <Text style={styles.avgLabel}>Média líq./hora</Text>
                    <Text style={styles.avgValue}>{formatCurrency(summary.avgNetPerHour)}</Text>
                  </View>
                </View>
              </View>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Nenhuma simulação salva ainda</Text>
            <Text style={styles.emptySubtitle}>
              Faça uma simulação na aba Simulador e toque em "Salvar simulação" para acompanhar suas
              ofertas aqui, 100% offline.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  listContent: {
    padding: 16,
    paddingBottom: 36,
    gap: 12,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  summaryWrapper: {
    marginBottom: 4,
  },
  summaryCard: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 14,
  },
  summaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  clearLink: {
    color: Palette.reject,
    fontSize: 13,
    fontWeight: '600',
  },
  countsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  countChip: {
    flex: 1,
    backgroundColor: Palette.surfaceElevated,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  countNumber: {
    fontSize: 20,
    fontWeight: '800',
  },
  countLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  avgRow: {
    flexDirection: 'row',
    gap: 10,
  },
  avgBox: {
    flex: 1,
    backgroundColor: Palette.surfaceElevated,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  avgLabel: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  avgValue: {
    color: Palette.text,
    fontSize: 17,
    fontWeight: '800',
  },
  itemCard: {
    backgroundColor: Palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 14,
    gap: 12,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  verdictPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  verdictPillText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  metaText: {
    color: Palette.textMuted,
    fontSize: 12,
  },
  itemMainRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemFare: {
    color: Palette.text,
    fontSize: 20,
    fontWeight: '800',
  },
  itemTripMeta: {
    color: Palette.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  itemMetrics: {
    alignItems: 'flex-end',
    gap: 2,
  },
  itemMetricLine: {
    color: Palette.textSecondary,
    fontSize: 12,
  },
  itemMetricStrong: {
    color: Palette.text,
    fontWeight: '700',
  },
  itemProfit: {
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  emptyBox: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 24,
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 20,
  },
});
