import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { formatCurrency, formatNumber } from '@/src/domain/calculator';
import {
  dismissNativeOverlay,
  getCaptureStatus,
  openAccessibilityPermissionSettings,
  openAndroidAppDetailsSettings,
  openOverlayPermissionSettings,
  setNativeCaptureEnabled,
  syncNativeCaptureSettings,
  triggerTestOverlay,
  UberCaptureStatus,
} from '@/src/native/uberCapture';
import { useAppState } from '@/src/state/AppContext';
import { getVerdictStyle, Palette } from '@/src/theme/theme';

const CONSENT_KEY = '@rotalucro/accessibility_consent:v1';

const INITIAL_STATUS: UberCaptureStatus = {
  supported: false,
  overlayGranted: false,
  accessibilityEnabled: false,
  serviceConnected: false,
  captureEnabled: true,
  lastUberEventAt: 0,
  uberEventsCount: 0,
  lastDiagnostic: 'Aguardando eventos da Uber Driver',
  lastCapture: null,
};

function formatTimeAgo(ts: number): string {
  if (!ts) return 'ainda não recebido';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `há ${diffSec}s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin} min`;
  return `há ${Math.floor(diffMin / 60)}h`;
}

export default function CaptureScreen() {
  const { settings } = useAppState();
  const [status, setStatus] = useState<UberCaptureStatus>(INITIAL_STATUS);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const refreshStatus = useCallback(async () => {
    const next = await getCaptureStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void AsyncStorage.getItem(CONSENT_KEY).then((val) => {
      if (val === 'true') setConsentAccepted(true);
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      syncNativeCaptureSettings(settings);
      void refreshStatus();
    }, [refreshStatus, settings])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshStatus();
      }
    });
    return () => sub.remove();
  }, [refreshStatus]);

  const handleAcceptConsent = async () => {
    setConsentAccepted(true);
    await AsyncStorage.setItem(CONSENT_KEY, 'true');
  };

  const handleToggleCapture = (value: boolean) => {
    setNativeCaptureEnabled(value);
    setStatus((prev) => ({ ...prev, captureEnabled: value }));
  };

  const handleOpenAccessibility = () => {
    if (!consentAccepted) {
      Alert.alert(
        'Confirme o aviso de privacidade',
        'Antes de abrir a Acessibilidade do Android, confirme abaixo que você entende que o serviço é 100% somente leitura e restrito às ofertas da Uber.'
      );
      return;
    }
    openAccessibilityPermissionSettings();
  };

  const handleTestOverlay = async () => {
    syncNativeCaptureSettings(settings);
    const shown = await triggerTestOverlay();
    if (!shown) {
      Alert.alert(
        'Permissão necessária',
        'Ative "Sobrepor a outros apps" (Passo 1) ou a Acessibilidade (Passo 2) para exibir o card flutuante.'
      );
      return;
    }
    void refreshStatus();
  };

  const isFullyReady =
    status.supported &&
    status.accessibilityEnabled &&
    status.serviceConnected &&
    status.captureEnabled;

  const lastVerdictStyle = status.lastCapture
    ? getVerdictStyle(status.lastCapture.verdict)
    : null;

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {/* Overall Status Card */}
      <View
        style={[
          styles.statusBanner,
          isFullyReady ? styles.statusReady : styles.statusPending,
        ]}>
        <View style={styles.statusHeader}>
          <View style={styles.statusTitleRow}>
            <SymbolView
              name={
                isFullyReady
                  ? { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }
                  : { ios: 'bolt.fill', android: 'bolt', web: 'bolt' }
              }
              size={24}
              tintColor={isFullyReady ? Palette.accept : Palette.consider}
            />
            <Text style={styles.statusTitle}>
              {!status.supported
                ? 'Disponível no app Android'
                : isFullyReady
                ? 'Captura automática ativa'
                : status.overlayGranted && status.accessibilityEnabled && !status.captureEnabled
                ? 'Captura pausada'
                : 'Falta ativar permissões'}
            </Text>
          </View>

          {status.supported ? (
            <Switch
              value={status.captureEnabled}
              onValueChange={handleToggleCapture}
              trackColor={{ false: Palette.border, true: Palette.accentMuted }}
              thumbColor={status.captureEnabled ? Palette.accent : Palette.textMuted}
            />
          ) : null}
        </View>

        <Text style={styles.statusSubtitle}>
          {!status.supported
            ? 'A leitura automática de ofertas da Uber e o card flutuante funcionam no aplicativo Android instalado (.apk).'
            : isFullyReady
            ? 'Ao receber uma oferta na Uber Driver, o RotaLucro exibirá o card flutuante no topo da tela com seu lucro líquido/bruto.'
            : 'Siga os 2 passos abaixo para permitir o card flutuante e a leitura somente-texto das ofertas da Uber Driver.'}
        </Text>
      </View>

      {/* Privacy & Compliance Prominent Disclosure */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Transparência, Privacidade e Termos</Text>
        <Text style={styles.bodyText}>
          Para calcular ofertas automaticamente na tela da <Text style={styles.bold}>Uber Driver</Text>,
          o RotaLucro utiliza a API de Acessibilidade do Android de forma{' '}
          <Text style={styles.bold}>100% passiva (somente leitura)</Text>:
        </Text>

        <View style={styles.bulletList}>
          <Text style={styles.bulletItem}>
            • <Text style={styles.bold}>O que lê:</Text> apenas os números da oferta (valor em R$,
            distâncias em km/m e tempos em min/h) dentro do app Uber Driver.
          </Text>
          <Text style={styles.bulletItem}>
            • <Text style={styles.bold}>Sem automação:</Text> nunca clica, nunca aceita nem recusa
            corridas por você — a decisão é sempre sua.
          </Text>
          <Text style={styles.bulletItem}>
            • <Text style={styles.bold}>100% offline e privado:</Text> não lê bancos, mensagens ou
            senhas, não salva nomes/endereços de passageiros e não envia dados para a internet.
          </Text>
        </View>

        <Pressable
          style={[styles.consentBtn, consentAccepted && styles.consentBtnAccepted]}
          onPress={handleAcceptConsent}>
          <Text
            style={[
              styles.consentBtnText,
              consentAccepted && styles.consentBtnTextAccepted,
            ]}>
            {consentAccepted
              ? '✓ Entendi e autorizo a leitura somente-texto da Uber'
              : 'Entendi e concordo em ativar a leitura passiva'}
          </Text>
        </Pressable>
      </View>

      {/* Permissions Checklist */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Configuração no Android (2 passos)</Text>

        {/* Step 1: Overlay */}
        <View style={styles.stepBox}>
          <View style={styles.stepTop}>
            <Text style={styles.stepLabel}>1. Sobrepor a outros apps</Text>
            <View
              style={[
                styles.badge,
                status.overlayGranted ? styles.badgeOk : styles.badgeWait,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: status.overlayGranted ? Palette.accept : Palette.consider },
                ]}>
                {status.overlayGranted ? 'Ativado' : 'Pendente'}
              </Text>
            </View>
          </View>
          <Text style={styles.stepDesc}>
            Permite mostrar o mini card com o semáforo (Aceitar / Avaliar / Recusar) no topo da tela
            enquanto a Uber está aberta.
          </Text>
          <Pressable
            style={[styles.actionBtn, !status.supported && styles.actionBtnDisabled]}
            disabled={!status.supported}
            onPress={openOverlayPermissionSettings}>
            <Text style={styles.actionBtnText}>
              {status.overlayGranted ? 'Revisar permissão de sobreposição' : 'Ativar sobreposição'}
            </Text>
          </Pressable>
        </View>

        {/* Step 2: Accessibility */}
        <View style={styles.stepBox}>
          <View style={styles.stepTop}>
            <Text style={styles.stepLabel}>2. Leitor de ofertas (Acessibilidade)</Text>
            <View
              style={[
                styles.badge,
                status.accessibilityEnabled ? styles.badgeOk : styles.badgeWait,
              ]}>
              <Text
                style={[
                  styles.badgeText,
                  { color: status.accessibilityEnabled ? Palette.accept : Palette.consider },
                ]}>
                {status.accessibilityEnabled ? 'Ativado' : 'Pendente'}
              </Text>
            </View>
          </View>
          <Text style={styles.stepDesc}>
            Em Acessibilidade → Apps transferidos/instalados, ative{' '}
            <Text style={styles.bold}>RotaLucro — Leitor de Ofertas</Text>.
          </Text>
          <Pressable
            style={[
              styles.actionBtn,
              (!status.supported || !consentAccepted) && styles.actionBtnDisabled,
            ]}
            disabled={!status.supported}
            onPress={handleOpenAccessibility}>
            <Text style={styles.actionBtnText}>
              {status.accessibilityEnabled ? 'Abrir Acessibilidade' : 'Ativar Acessibilidade'}
            </Text>
          </Pressable>
        </View>

        {/* Xiaomi / Android 13+ Restricted Settings Guide */}
        <View style={styles.tipBox}>
          <Text style={styles.tipTitle}>Apareceu "Configuração restrita" no Android / Xiaomi?</Text>
          <Text style={styles.tipText}>
            No Android 13+ (incluindo Xiaomi/MIUI/HyperOS), apps instalados por APK fora da Play
            Store exigem liberar um bloqueio de segurança uma única vez:
          </Text>
          <Text style={styles.tipSteps}>
            1. Toque em <Text style={styles.bold}>Abrir Detalhes do App</Text> abaixo.{'\n'}
            2. Toque nos <Text style={styles.bold}>3 pontinhos (⋮)</Text> no canto superior direito
            (ou role até o fim no Xiaomi) e toque em{' '}
            <Text style={styles.bold}>Permitir configurações restritas</Text>.{'\n'}
            3. Volte aqui e toque em <Text style={styles.bold}>Ativar Acessibilidade</Text>.
          </Text>
          <Pressable
            style={[styles.secondaryBtn, !status.supported && styles.actionBtnDisabled]}
            disabled={!status.supported}
            onPress={openAndroidAppDetailsSettings}>
            <Text style={styles.secondaryBtnText}>Abrir Detalhes do App</Text>
          </Pressable>
        </View>
      </View>

      {/* Test Overlay Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Testar Card Flutuante</Text>
        <Text style={styles.bodyText}>
          Veja agora como o painel aparece no topo da tela usando suas metas e custos configurados
          em <Text style={styles.bold}>Meu Carro</Text> (simula uma oferta de R$ 24,50 • 10,2 km •
          23 min).
        </Text>
        <View style={styles.testRow}>
          <Pressable
            style={[styles.primaryBtn, !status.supported && styles.actionBtnDisabled]}
            disabled={!status.supported}
            onPress={() => void handleTestOverlay()}>
            <Text style={styles.primaryBtnText}>Exibir card de teste</Text>
          </Pressable>
          <Pressable
            style={[styles.secondaryBtnSmall, !status.supported && styles.actionBtnDisabled]}
            disabled={!status.supported}
            onPress={dismissNativeOverlay}>
            <Text style={styles.secondaryBtnText}>Fechar</Text>
          </Pressable>
        </View>
      </View>

      {/* Live Diagnostic Panel */}
      {status.supported ? (
        <View style={styles.card}>
          <View style={styles.stepTop}>
            <Text style={styles.cardTitle}>Diagnóstico da Leitura</Text>
            <Pressable onPress={() => void refreshStatus()}>
              <Text style={styles.refreshLink}>Atualizar</Text>
            </Pressable>
          </View>
          <Text style={styles.bodyText}>
            Serviço conectado:{' '}
            <Text
              style={[
                styles.bold,
                { color: status.serviceConnected ? Palette.accept : Palette.consider },
              ]}>
              {status.serviceConnected
                ? 'Sim (pronto para ler a Uber)'
                : status.accessibilityEnabled
                ? 'Desconectado — desligue e ligue a Acessibilidade'
                : 'Não ativado'}
            </Text>
          </Text>
          <Text style={styles.bodyText}>
            Eventos da Uber: <Text style={styles.bold}>{status.uberEventsCount}</Text> (
            {formatTimeAgo(status.lastUberEventAt)})
          </Text>
          <Text style={styles.diagMessage}>{status.lastDiagnostic}</Text>
        </View>
      ) : null}

      {/* Last Captured Numeric Summary */}
      {status.lastCapture && lastVerdictStyle ? (
        <View style={styles.card}>
          <View style={styles.stepTop}>
            <Text style={styles.cardTitle}>
              Última leitura {status.lastCapture.isTest ? '(Teste)' : '(Uber)'}
            </Text>
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: lastVerdictStyle.bg,
                  borderColor: lastVerdictStyle.border,
                },
              ]}>
              <Text style={[styles.badgeText, { color: lastVerdictStyle.color }]}>
                {status.lastCapture.verdictTitle}
              </Text>
            </View>
          </View>
          <Text style={styles.bodyText}>
            Oferta {formatCurrency(status.lastCapture.fare)} •{' '}
            {formatNumber(status.lastCapture.totalDistanceKm, 1)} km •{' '}
            {Math.round(status.lastCapture.totalDurationMin)} min
          </Text>
          <Text style={styles.lastMetrics}>
            {formatCurrency(status.lastCapture.evaluatedPerKm)}/km •{' '}
            {formatCurrency(status.lastCapture.evaluatedPerHour)}/h • Lucro{' '}
            {formatCurrency(status.lastCapture.netProfit)}
          </Text>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  content: {
    padding: 16,
    paddingBottom: 56,
    gap: 14,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  statusBanner: {
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 8,
  },
  statusReady: {
    backgroundColor: Palette.acceptBg,
    borderColor: Palette.acceptBorder,
  },
  statusPending: {
    backgroundColor: Palette.surface,
    borderColor: Palette.border,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  statusTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '800',
    flexShrink: 1,
  },
  statusSubtitle: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 16,
    gap: 12,
  },
  cardTitle: {
    color: Palette.text,
    fontSize: 16,
    fontWeight: '700',
  },
  bodyText: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  bold: {
    color: Palette.text,
    fontWeight: '700',
  },
  bulletList: {
    gap: 6,
  },
  bulletItem: {
    color: Palette.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  consentBtn: {
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1.5,
    borderColor: Palette.info,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  consentBtnAccepted: {
    backgroundColor: Palette.accentMuted,
    borderColor: Palette.accent,
  },
  consentBtnText: {
    color: Palette.info,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  consentBtnTextAccepted: {
    color: Palette.accent,
  },
  stepBox: {
    backgroundColor: Palette.surfaceElevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 14,
    gap: 8,
  },
  stepTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepLabel: {
    color: Palette.text,
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  stepDesc: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeOk: {
    backgroundColor: Palette.acceptBg,
    borderColor: Palette.acceptBorder,
  },
  badgeWait: {
    backgroundColor: Palette.considerBg,
    borderColor: Palette.considerBorder,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  actionBtn: {
    backgroundColor: Palette.accent,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 2,
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  actionBtnText: {
    color: '#062011',
    fontSize: 13.5,
    fontWeight: '800',
  },
  tipBox: {
    backgroundColor: Palette.infoMuted,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    padding: 14,
    gap: 8,
  },
  tipTitle: {
    color: Palette.info,
    fontSize: 13.5,
    fontWeight: '800',
  },
  tipText: {
    color: Palette.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
  },
  tipSteps: {
    color: Palette.text,
    fontSize: 12.5,
    lineHeight: 19,
  },
  testRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryBtn: {
    flex: 2,
    backgroundColor: Palette.accent,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#062011',
    fontSize: 14,
    fontWeight: '800',
  },
  secondaryBtn: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 11,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 2,
  },
  secondaryBtnSmall: {
    flex: 1,
    backgroundColor: Palette.surfaceElevated,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: Palette.text,
    fontSize: 13.5,
    fontWeight: '700',
  },
  lastMetrics: {
    color: Palette.accent,
    fontSize: 15,
    fontWeight: '800',
  },
  refreshLink: {
    color: Palette.info,
    fontSize: 13,
    fontWeight: '700',
  },
  diagMessage: {
    color: Palette.text,
    fontSize: 12.5,
    backgroundColor: Palette.surfaceElevated,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 10,
  },
});
