import React, { useState } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';

import { IOS_COLORS } from '@/constants/colors';
import { resolverFuenteImagenProducto } from '@/lib/product-images';

export type ProductImageProps = {
  uri?: string | null;
  productName?: string;
  size?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/**
 * Imagen de producto optimizada con `expo-image`:
 * - Soporta fotos subidas a Supabase, fotos de galería/cámara e imágenes IA locales
 * - Si el producto aún no tiene foto guardada, muestra automáticamente su imagen IA acorde al nombre
 * - Transición suave al cargar y respaldo elegante
 */
export function ProductImage({
  uri,
  productName,
  size = 84,
  borderRadius = 16,
  style,
  accessibilityLabel = 'Foto del producto',
}: ProductImageProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const cacheKey = `${uri ?? ''}`;
  const source = resolverFuenteImagenProducto(uri);
  const showImage = Boolean(source) && failedKey !== cacheKey;
  const iconSize = Math.max(20, Math.round(size * 0.42));

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius,
        },
        style,
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {showImage && source ? (
        <Image
          source={source}
          style={styles.image}
          contentFit="contain"
          transition={240}
          cachePolicy="memory-disk"
          onError={() => setFailedKey(cacheKey)}
        />
      ) : (
        <View style={styles.placeholder}>
          <Ionicons
            name="cube-outline"
            size={iconSize}
            color={IOS_COLORS.primary}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
    borderWidth: 0.5,
    borderColor: IOS_COLORS.border,
    padding: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
  },
});
