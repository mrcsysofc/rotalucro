import { NativeModules, Platform } from 'react-native';
import { calculateVehicleCostPerKm } from '../domain/calculator';
import { AppSettings, Verdict } from '../domain/types';

export interface LastCapturedOffer {
  timestamp: number;
  isTest: boolean;
  fare: number;
  totalDistanceKm: number;
  totalDurationMin: number;
  estimatedCost: number;
  netProfit: number;
  grossPerKm: number;
  netPerKm: number;
  grossPerHour: number;
  netPerHour: number;
  evaluatedPerKm: number;
  evaluatedPerHour: number;
  evaluationMode: 'net' | 'gross';
  verdict: Verdict;
  verdictTitle: string;
  verdictReason: string;
}

export interface UberCaptureStatus {
  supported: boolean;
  overlayGranted: boolean;
  accessibilityEnabled: boolean;
  serviceConnected: boolean;
  captureEnabled: boolean;
  lastUberEventAt: number;
  uberEventsCount: number;
  lastDiagnostic: string;
  lastCapture: LastCapturedOffer | null;
}

interface NativeUberCapture {
  getStatus(): Promise<{
    overlayGranted: boolean;
    accessibilityEnabled: boolean;
    serviceConnected: boolean;
    captureEnabled: boolean;
    lastUberEventAt: number;
    uberEventsCount: number;
    lastDiagnostic: string;
    lastCaptureJson: string | null;
  }>;
  syncSettings(
    costPerKm: number,
    evaluationMode: string,
    minPerKm: number,
    minPerHour: number,
    cautionTolerancePercent: number
  ): void;
  setCaptureEnabled(enabled: boolean): void;
  openOverlaySettings(): void;
  openAccessibilitySettings(): void;
  openAppDetailsSettings(): void;
  showTestOverlay(): Promise<boolean>;
  hideOverlay(): void;
}

const nativeModule: NativeUberCapture | undefined =
  Platform.OS === 'android' ? NativeModules.UberCapture : undefined;

export function isNativeCaptureSupported(): boolean {
  return Boolean(nativeModule);
}

export async function getCaptureStatus(): Promise<UberCaptureStatus> {
  if (!nativeModule) {
    return {
      supported: false,
      overlayGranted: false,
      accessibilityEnabled: false,
      serviceConnected: false,
      captureEnabled: false,
      lastUberEventAt: 0,
      uberEventsCount: 0,
      lastDiagnostic: 'Disponível apenas no APK Android',
      lastCapture: null,
    };
  }

  const raw = await nativeModule.getStatus();
  let lastCapture: LastCapturedOffer | null = null;
  if (raw.lastCaptureJson) {
    try {
      lastCapture = JSON.parse(raw.lastCaptureJson) as LastCapturedOffer;
    } catch {
      lastCapture = null;
    }
  }

  return {
    supported: true,
    overlayGranted: raw.overlayGranted,
    accessibilityEnabled: raw.accessibilityEnabled,
    serviceConnected: Boolean(raw.serviceConnected),
    captureEnabled: raw.captureEnabled,
    lastUberEventAt: raw.lastUberEventAt ?? 0,
    uberEventsCount: raw.uberEventsCount ?? 0,
    lastDiagnostic: raw.lastDiagnostic ?? 'Aguardando eventos da Uber Driver',
    lastCapture,
  };
}

export function syncNativeCaptureSettings(settings: AppSettings): void {
  if (!nativeModule) return;
  const cost = calculateVehicleCostPerKm(settings.vehicleCost);
  nativeModule.syncSettings(
    cost.totalCostPerKm,
    settings.goals.evaluationMode,
    settings.goals.minPerKm,
    settings.goals.minPerHour,
    settings.goals.cautionTolerancePercent
  );
}

export function setNativeCaptureEnabled(enabled: boolean): void {
  nativeModule?.setCaptureEnabled(enabled);
}

export function openOverlayPermissionSettings(): void {
  nativeModule?.openOverlaySettings();
}

export function openAccessibilityPermissionSettings(): void {
  nativeModule?.openAccessibilitySettings();
}

export function openAndroidAppDetailsSettings(): void {
  nativeModule?.openAppDetailsSettings();
}

export async function triggerTestOverlay(): Promise<boolean> {
  if (!nativeModule) return false;
  return nativeModule.showTestOverlay();
}

export function dismissNativeOverlay(): void {
  nativeModule?.hideOverlay();
}
