import { Verdict } from '../domain/types';

export const Palette = {
  bg: '#0B0F14',
  surface: '#131A22',
  surfaceElevated: '#1A232E',
  border: '#263241',
  text: '#F3F6FA',
  textSecondary: '#9AA8B8',
  textMuted: '#6D7C8E',
  accent: '#22C55E',
  accentMuted: 'rgba(34, 197, 94, 0.16)',
  info: '#38BDF8',
  infoMuted: 'rgba(56, 189, 248, 0.14)',

  accept: '#22C55E',
  acceptBg: 'rgba(34, 197, 94, 0.16)',
  acceptBorder: 'rgba(34, 197, 94, 0.45)',

  consider: '#F59E0B',
  considerBg: 'rgba(245, 158, 11, 0.16)',
  considerBorder: 'rgba(245, 158, 11, 0.45)',

  reject: '#EF4444',
  rejectBg: 'rgba(239, 68, 68, 0.16)',
  rejectBorder: 'rgba(239, 68, 68, 0.45)',
} as const;

export function getVerdictStyle(verdict: Verdict) {
  switch (verdict) {
    case 'accept':
      return {
        color: Palette.accept,
        bg: Palette.acceptBg,
        border: Palette.acceptBorder,
      };
    case 'consider':
      return {
        color: Palette.consider,
        bg: Palette.considerBg,
        border: Palette.considerBorder,
      };
    case 'reject':
      return {
        color: Palette.reject,
        bg: Palette.rejectBg,
        border: Palette.rejectBorder,
      };
  }
}
