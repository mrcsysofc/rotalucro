import { parseLocaleNumber } from './calculator';
import { RideInput } from './types';

export interface ParsedUberOffer {
  input: RideInput;
  /** Assinatura numérica usada para evitar repetir o mesmo card em loop */
  fingerprint: string;
}

const NON_OFFER_MARKERS = [
  'ganhos de hoje',
  'ganhos da semana',
  'saldo disponível',
  'saldo disponivel',
  'resumo da viagem',
  'detalhes da viagem',
  'extrato',
  'transferir',
  'rotalucro',
];

const BONUS_FARE_MARKERS = [
  'inclui',
  'incluído',
  'incluido',
  'est. de',
  'dinâmico',
  'dinamico',
  'bônus',
  'bonus',
  'extra',
  'gorjeta',
  'taxa',
  'uber pro',
  '/km',
  '/h',
];

/**
 * Extrai apenas dados numéricos de uma oferta de corrida da Uber (R$, km/m e min/h).
 * Nenhum nome de passageiro, endereço ou dado pessoal é retido.
 */
export function parseUberOfferLines(rawLines: string[]): ParsedUberOffer | null {
  const lines = rawLines
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) return null;

  const fullLower = lines.join(' | ').toLowerCase();
  if (NON_OFFER_MARKERS.some((marker) => fullLower.includes(marker))) {
    return null;
  }

  // 1. Extrair valor principal da corrida (R$)
  const primaryFares: number[] = [];
  const fallbackFares: number[] = [];
  const fareRegex = /R\$\s*(\d{1,4}(?:\.\d{3})*(?:,\d{1,2})?|\d+(?:\.\d{1,2})?)(?!\s*[/\d])/gi;

  for (const line of lines) {
    const lower = line.toLowerCase();
    const isBonusLine = BONUS_FARE_MARKERS.some((m) => lower.includes(m));
    let match: RegExpExecArray | null;
    fareRegex.lastIndex = 0;

    while ((match = fareRegex.exec(line)) !== null) {
      const value = parseLocaleNumber(match[1]);
      if (value >= 3 && value <= 2000) {
        if (isBonusLine) {
          fallbackFares.push(value);
        } else {
          primaryFares.push(value);
        }
      }
    }
  }

  const fare =
    primaryFares.length > 0
      ? Math.max(...primaryFares)
      : fallbackFares.length > 0
      ? Math.max(...fallbackFares)
      : 0;

  if (fare <= 0) return null;

  // 2. Extrair distâncias (km e metros) preservando ordem (embarque -> viagem)
  const distancesKm: number[] = [];
  const distRegex = /(?:^|[^\w/])(\d+(?:[.,]\d+)?)\s*(km|m)(?![a-zA-Z])/gi;

  for (const line of lines) {
    let match: RegExpExecArray | null;
    distRegex.lastIndex = 0;
    while ((match = distRegex.exec(line)) !== null) {
      const num = parseLocaleNumber(match[1]);
      const unit = match[2].toLowerCase();
      if (unit === 'km') {
        if (num >= 0.1 && num <= 500) {
          distancesKm.push(num);
        }
      } else if (unit === 'm') {
        // Ignora números improváveis (ex: "1 m" ou "50000 m")
        if (num >= 50 && num <= 9999) {
          distancesKm.push(num / 1000);
        }
      }
    }
  }

  if (distancesKm.length === 0) return null;

  let pickupDistanceKm = 0;
  let tripDistanceKm = 0;
  if (distancesKm.length === 1) {
    tripDistanceKm = distancesKm[0];
  } else {
    pickupDistanceKm = distancesKm[0];
    tripDistanceKm = distancesKm[1];
  }

  // 3. Extrair durações (h + min, ou min, ou h) preservando ordem (embarque -> viagem)
  const durationsMin: number[] = [];
  const durationRegex =
    /(?:(\d{1,2})\s*h(?:oras?)?\s*(\d{1,2})\s*(?:min(?:utos?)?)?)|(?:(\d{1,3})\s*min(?:utos?)?)|(?:(\d{1,2})\s*h(?:oras?)?(?!\s*\/))/gi;

  for (const line of lines) {
    let match: RegExpExecArray | null;
    durationRegex.lastIndex = 0;
    while ((match = durationRegex.exec(line)) !== null) {
      let totalMin = 0;
      if (match[1] && match[2]) {
        totalMin = Number.parseInt(match[1], 10) * 60 + Number.parseInt(match[2], 10);
      } else if (match[3]) {
        totalMin = Number.parseInt(match[3], 10);
      } else if (match[4]) {
        // Evita capturar "/h"
        const startIdx = match.index;
        const prevChar = startIdx > 0 ? line[startIdx - 1] : '';
        if (prevChar !== '/') {
          totalMin = Number.parseInt(match[4], 10) * 60;
        }
      }

      if (totalMin >= 1 && totalMin <= 600) {
        durationsMin.push(totalMin);
      }
    }
  }

  if (durationsMin.length === 0) return null;

  let pickupDurationMin = 0;
  let tripDurationMin = 0;
  if (durationsMin.length === 1) {
    tripDurationMin = durationsMin[0];
  } else {
    pickupDurationMin = durationsMin[0];
    tripDurationMin = durationsMin[1];
  }

  const totalKm = pickupDistanceKm + tripDistanceKm;
  const totalMin = pickupDurationMin + tripDurationMin;
  if (totalKm <= 0 || totalMin <= 0) return null;

  const fingerprint = `${fare.toFixed(2)}|${totalKm.toFixed(2)}|${Math.round(totalMin)}`;

  return {
    input: {
      fare,
      pickupDistanceKm,
      tripDistanceKm,
      pickupDurationMin,
      tripDurationMin,
    },
    fingerprint,
  };
}
