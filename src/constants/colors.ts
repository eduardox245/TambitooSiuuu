/**
 * Sistema visual iOS Nativo Minimalista (estilo Apple) para TAMBITOO.
 * - Fondo agrupado limpio (#F2F2F7) sin bloques de color pesados
 * - Tipografía en negro profundo (#111113) y grises neutros de Apple
 * - Morado (#652A91) y amarillo (#FFD044) reservados para acentos con intención
 * - Áreas táctiles cómodas para adultos (>= 48px)
 */
export const IOS_COLORS = {
  // Acentos de marca TAMBITOO (uso sutil y elegante)
  primary: '#652A91',
  primaryDark: '#4D1E70',
  primarySoft: '#F3ECF8',
  primaryTint: '#F8F4FC',
  accent: '#FFD044',
  accentDark: '#7C5800',
  accentSoft: '#FFF8DF',

  // Superficies nativas de iOS
  background: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#E5E5EA',
  searchFill: '#E5E5EA',

  // Tipografía neutra de alto contraste (Apple HIG)
  textPrimary: '#111113',
  textSecondary: '#6E6E73',
  textTertiary: '#8E8E93',
  textOnPrimary: '#FFFFFF',

  // Separadores ultra sutiles (hairline estilo iOS)
  border: 'rgba(60, 60, 67, 0.09)',
  separator: 'rgba(60, 60, 67, 0.10)',

  // Estados semánticos iOS
  danger: '#D9304E',
  dangerSoft: '#FFF0F2',
  success: '#1F8E52',
  successSoft: '#EBF8F0',

  // Sombras neutras difusas y overlays
  shadow: '#000000',
  overlay: 'rgba(17, 17, 19, 0.42)',
} as const;

export const IOS_RADIUS = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 26,
  full: 999,
} as const;

export const IOS_TOUCH = {
  minHeight: 48,
  buttonHeight: 52,
  primaryButtonHeight: 54,
  inputHeight: 52,
} as const;
