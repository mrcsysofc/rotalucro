import { describe, expect, it } from 'vitest';
import { parseUberOfferLines } from './uberOfferParser';

describe('parseUberOfferLines', () => {
  it('parses standard Uber Driver Brazil offer with pickup + trip and dynamic bonus text', () => {
    const parsed = parseUberOfferLines([
      'UberX',
      'R$ 24,50',
      'Inclui R$ 3,50 de preço dinâmico',
      '5 min (1,8 km) de distância',
      'Av. Paulista, 1000',
      'Viagem de 18 min (8,4 km)',
      'Rua Augusta, 500',
      'Aceitar',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(24.5);
    expect(parsed!.input.pickupDistanceKm).toBeCloseTo(1.8);
    expect(parsed!.input.tripDistanceKm).toBeCloseTo(8.4);
    expect(parsed!.input.pickupDurationMin).toBe(5);
    expect(parsed!.input.tripDurationMin).toBe(18);
  });

  it('parses pickup distance in meters and trip in km', () => {
    const parsed = parseUberOfferLines([
      'Uber Flash',
      'R$ 15,20',
      '3 min (750 m)',
      '14 min (6,2 km)',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(15.2);
    expect(parsed!.input.pickupDistanceKm).toBeCloseTo(0.75);
    expect(parsed!.input.tripDistanceKm).toBeCloseTo(6.2);
    expect(parsed!.input.pickupDurationMin).toBe(3);
    expect(parsed!.input.tripDurationMin).toBe(14);
  });

  it('parses hour + minute trip durations', () => {
    const parsed = parseUberOfferLines([
      'Uber Comfort',
      'R$ 98,00',
      '4 min (1,2 km)',
      '1 h 15 min (48,5 km)',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(98);
    expect(parsed!.input.pickupDurationMin).toBe(4);
    expect(parsed!.input.tripDurationMin).toBe(75);
  });

  it('ignores non-offer screens like earnings summary or receipt', () => {
    const parsed = parseUberOfferLines([
      'Ganhos de hoje',
      'R$ 215,00',
      '120 km',
      '4 h 30 min',
    ]);

    expect(parsed).toBeNull();
  });

  it('parses real Uber Driver Brazil offer screenshot 1 (R$ 23,02 with Est. R$/km and +R$ 1,75 incluído)', () => {
    const parsed = parseUberOfferLines([
      'UberX',
      'Exclusivo',
      'R$ 23,02',
      'Est. de R$1,17/km',
      '4,87 (509)',
      '+R$ 1,75 incluído',
      '+10% de ganhos Uber Pro',
      '6 min (2.4 km)',
      'Rua do Lírio, Parque Primavera, Aparecida de Goiânia',
      '24 minutos (17.2 km)',
      'Rodoviária de Goiânia, Saída Norte (Lojas Americanas), Setor Central',
      'Aceitar',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(23.02);
    expect(parsed!.input.pickupDistanceKm).toBeCloseTo(2.4);
    expect(parsed!.input.tripDistanceKm).toBeCloseTo(17.2);
    expect(parsed!.input.pickupDurationMin).toBe(6);
    expect(parsed!.input.tripDurationMin).toBe(24);
  });

  it('parses real Uber Driver Brazil overlay screenshot 2 (R$ 14,03 with Est. R$1,53/km)', () => {
    const parsed = parseUberOfferLines([
      'UberX',
      'Exclusivo',
      'R$ 14,03',
      'Est. de R$1,53/km',
      '4,92 (686)',
      '+10% de ganhos Uber Pro',
      '5 min (1.8 km)',
      'Rua Paraíso, Jardim Paraíso, Aparecida de Goiânia',
      '11 minutos (7.4 km)',
      'R. Das Acácias com Av. Chile e R. 05, Residencial Brasicon, Aparecida de Goiânia',
      'Aceitar',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(14.03);
    expect(parsed!.input.pickupDistanceKm).toBeCloseTo(1.8);
    expect(parsed!.input.tripDistanceKm).toBeCloseTo(7.4);
    expect(parsed!.input.pickupDurationMin).toBe(5);
    expect(parsed!.input.tripDurationMin).toBe(11);
  });

  it('parses Trip Radar screenshot with NBSP spaces, background map Ganhos de hoje header, surge pins, and Viagem longa badge', () => {
    const parsed = parseUberOfferLines([
      'Ganhos de hoje',
      'R$\u00A00,00',
      '+R$\u00A012,00',
      'UberX',
      'R$\u00A043,05',
      'Est. de R$1,36/km',
      '4,82 (1136)',
      'Verificado',
      '+10% de ganhos Uber Pro',
      'Viagem longa (mais de 30\u00A0min)',
      '8\u00A0min (3.4\u00A0km)',
      '51\u00A0minutos (28.2\u00A0km)',
      'Tenho interesse',
    ]);

    expect(parsed).not.toBeNull();
    expect(parsed!.input.fare).toBeCloseTo(43.05);
    expect(parsed!.input.pickupDistanceKm).toBeCloseTo(3.4);
    expect(parsed!.input.tripDistanceKm).toBeCloseTo(28.2);
    expect(parsed!.input.pickupDurationMin).toBe(8);
    expect(parsed!.input.tripDurationMin).toBe(51);
  });

  it('returns null when fare, distance, or duration is missing', () => {
    expect(parseUberOfferLines(['UberX', 'R$ 22,00', '15 min'])).toBeNull();
    expect(parseUberOfferLines(['UberX', '8,5 km', '15 min'])).toBeNull();
  });
});
