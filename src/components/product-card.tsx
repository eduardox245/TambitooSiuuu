import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/animated-pressable';
import { ProductImage } from '@/components/product-image';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';

export type ProductoItem = {
  id: string;
  nombre: string;
  tipo: 'unidad' | 'kilo';
  precio: number;
  imagen_url?: string | null;
};

type ProductCardProps = {
  producto: ProductoItem;
  index: number;
  onEdit: (producto: ProductoItem) => void;
  onDelete: (producto: ProductoItem) => void;
  onPressImage?: (producto: ProductoItem) => void;
};

/**
 * Tarjeta horizontal estilo iOS diseñada para adultos:
 * - Foto redondeada al costado izquierdo (88×88)
 * - Información clara y grande (>= 16px) a la derecha
 * - Botones amplios (>= 48px de alto) con ícono + texto en español
 */
export function ProductCard({
  producto,
  index,
  onEdit,
  onDelete,
  onPressImage,
}: ProductCardProps) {
  const animDelay = Math.min(index, 8) * 45;
  const esKilo = producto.tipo === 'kilo';

  return (
    <Animated.View
      entering={FadeInDown.delay(animDelay).duration(320).springify().damping(20)}
      style={styles.card}
    >
      {/* Fila principal horizontal: Imagen + Información */}
      <View style={styles.topRow}>
        <AnimatedPressable
          haptic="light"
          scaleTo={0.95}
          onPress={() => (onPressImage ? onPressImage(producto) : onEdit(producto))}
          accessibilityRole="button"
          accessibilityLabel={`Cambiar o ver foto de ${producto.nombre}`}
        >
          <View style={styles.imageWrapper}>
            <ProductImage
              uri={producto.imagen_url}
              productName={producto.nombre}
              size={88}
              borderRadius={IOS_RADIUS.md}
              accessibilityLabel={`Foto de ${producto.nombre}`}
            />
            {!producto.imagen_url && (
              <View style={styles.addPhotoBadge}>
                <Ionicons name="camera" size={14} color={IOS_COLORS.textOnPrimary} />
              </View>
            )}
          </View>
        </AnimatedPressable>

        <View style={styles.infoColumn}>
          <Text style={styles.productName} numberOfLines={2}>
            {producto.nombre}
          </Text>

          <Text style={styles.typeText}>
            {esKilo ? 'Venta por kilo' : 'Venta por unidad'}
          </Text>

          <View style={styles.pricePillRow}>
            <LinearGradient
              colors={['#652A91', '#8A3AC8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.pricePill}
            >
              <Text style={styles.productPrice}>
                S/ {Number(producto.precio).toFixed(2)}
              </Text>
              <Text style={styles.priceUnit}>
                {esKilo ? ' / kg' : ' / unid'}
              </Text>
            </LinearGradient>
          </View>
        </View>
      </View>

      {/* Separador sutil estilo iOS */}
      <View style={styles.divider} />

      {/* Acciones grandes (>= 48px) con ícono + texto claro */}
      <View style={styles.actionsRow}>
        <AnimatedPressable
          style={styles.editButton}
          haptic="light"
          onPress={() => onEdit(producto)}
          accessibilityRole="button"
          accessibilityLabel={`Editar ${producto.nombre}`}
        >
          <Ionicons
            name="create-outline"
            size={20}
            color={IOS_COLORS.textPrimary}
          />
          <Text style={styles.editButtonText}>Editar</Text>
        </AnimatedPressable>

        <AnimatedPressable
          style={styles.deleteButton}
          haptic="light"
          onPress={() => onDelete(producto)}
          accessibilityRole="button"
          accessibilityLabel={`Eliminar ${producto.nombre}`}
        >
          <Ionicons
            name="trash-outline"
            size={20}
            color={IOS_COLORS.danger}
          />
          <Text style={styles.deleteButtonText}>Eliminar</Text>
        </AnimatedPressable>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#2B0F47',
    shadowOpacity: 0.07,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  imageWrapper: {
    position: 'relative',
  },
  addPhotoBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: IOS_COLORS.surface,
  },
  infoColumn: {
    flex: 1,
    marginLeft: 16,
    gap: 4,
  },
  productName: {
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.2,
    lineHeight: 23,
  },
  typeText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '500',
  },
  pricePillRow: {
    flexDirection: 'row',
    marginTop: 6,
  },
  pricePill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: IOS_RADIUS.full,
  },
  productPrice: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  priceUnit: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 13,
    fontWeight: '600',
  },
  divider: {
    height: 0.5,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editButton: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  editButtonText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  deleteButtonText: {
    color: IOS_COLORS.danger,
    fontSize: 16,
    fontWeight: '600',
  },
});
