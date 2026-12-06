import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';

type IosScreenHeaderProps = {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  badgeNumber?: number | string;
  badgeLabel?: string;
  rightIcon?: keyof typeof Ionicons.glyphMap;
};

/**
 * Encabezado nativo estilo Apple Large Title:
 * - Fondo limpio sin bloques de color pesados
 * - Botón "Volver" estilo iOS arriba a la izquierda (fácil de tocar)
 * - Título grande en negro profundo (#111113) con jerarquía editorial clara
 */
export function IosScreenHeader({
  title,
  subtitle,
  showBack = true,
  badgeNumber,
  badgeLabel,
  rightIcon,
}: IosScreenHeaderProps) {
  const router = useRouter();

  return (
    <View style={styles.header}>
      {showBack && (
        <View style={styles.navBar}>
          <AnimatedPressable
            style={styles.backPill}
            haptic="light"
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver"
          >
            <Ionicons
              name="chevron-back"
              size={24}
              color={IOS_COLORS.primary}
            />
            <Text style={styles.backLabel}>Inicio</Text>
          </AnimatedPressable>
        </View>
      )}

      <View style={styles.titleRow}>
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {badgeNumber !== undefined ? (
          <View style={styles.badge}>
            <Text style={styles.badgeNumber}>{badgeNumber}</Text>
            {badgeLabel ? (
              <Text style={styles.badgeLabel}>{badgeLabel}</Text>
            ) : null}
          </View>
        ) : rightIcon ? (
          <View style={styles.rightIconBox}>
            <Ionicons name={rightIcon} size={24} color={IOS_COLORS.primary} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: IOS_COLORS.background,
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 14,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    marginLeft: -8,
  },
  backPill: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
    paddingRight: 14,
    borderRadius: IOS_RADIUS.full,
  },
  backLabel: {
    color: IOS_COLORS.primary,
    fontSize: 17,
    fontWeight: '600',
    marginLeft: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    color: IOS_COLORS.textPrimary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '500',
    marginTop: 2,
  },
  badge: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 64,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  badgeNumber: {
    color: IOS_COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
  },
  badgeLabel: {
    color: IOS_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  rightIconBox: {
    width: IOS_TOUCH.minHeight,
    height: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.full,
    backgroundColor: IOS_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
});
