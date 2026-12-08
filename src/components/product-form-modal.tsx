import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedPressable } from '@/components/animated-pressable';
import { pausarBloqueoPorSistema } from '@/components/auth-gate';
import { ProductImage } from '@/components/product-image';
import { ProductoItem } from '@/components/product-card';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import { SAMPLE_PRODUCT_IMAGES } from '@/lib/product-images';

export type ProductFormData = {
  nombre: string;
  tipo: 'unidad' | 'kilo';
  precio: number;
  imagenUri: string | null;
  imagenMimeType?: string | null;
};

type ProductFormModalProps = {
  visible: boolean;
  productoEditando: ProductoItem | null;
  guardando: boolean;
  onClose: () => void;
  onSave: (data: ProductFormData) => Promise<void>;
};

export function ProductFormModal({
  visible,
  productoEditando,
  guardando,
  onClose,
  onSave,
}: ProductFormModalProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates?.height || 0);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const desplazarAlCampo = (esPrecio = false) => {
    setTimeout(() => {
      if (esPrecio) {
        scrollRef.current?.scrollToEnd({ animated: true });
      } else {
        scrollRef.current?.scrollTo({ y: 180, animated: true });
      }
    }, 160);
  };

  const [nombre, setNombre] = useState(productoEditando?.nombre ?? '');
  const [tipo, setTipo] = useState<'unidad' | 'kilo'>(
    productoEditando?.tipo ?? 'unidad'
  );
  const [precio, setPrecio] = useState(
    productoEditando ? String(productoEditando.precio) : ''
  );
  const [imagenUri, setImagenUri] = useState<string | null>(
    productoEditando?.imagen_url ?? null
  );
  const [imagenMimeType, setImagenMimeType] = useState<string | null>(null);
  const [mostrarMuestras, setMostrarMuestras] = useState(false);
  const [mostrarUrlInput, setMostrarUrlInput] = useState(false);
  const [urlManual, setUrlManual] = useState('');

  const elegirDeGaleria = async () => {
    pausarBloqueoPorSistema(true);
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert(
          'Permiso necesario',
          'Activa el acceso a tus fotos en Configuración del celular para elegir una imagen.'
        );
        return;
      }

      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });

      if (!resultado.canceled && resultado.assets[0]) {
        const asset = resultado.assets[0];
        setImagenUri(asset.uri);
        setImagenMimeType(asset.mimeType ?? null);
        setMostrarMuestras(false);
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    } catch {
      Alert.alert(
        'No se pudo abrir la galería',
        'Inténtalo nuevamente en unos segundos.'
      );
    } finally {
      setTimeout(() => pausarBloqueoPorSistema(false), 1000);
    }
  };

  const tomarFoto = async () => {
    pausarBloqueoPorSistema(true);
    try {
      const permiso = await ImagePicker.requestCameraPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert(
          'Permiso de cámara necesario',
          'Activa el acceso a la cámara en Configuración del celular para tomar fotos de tus productos.'
        );
        return;
      }

      const resultado = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.78,
      });

      if (!resultado.canceled && resultado.assets[0]) {
        const asset = resultado.assets[0];
        setImagenUri(asset.uri);
        setImagenMimeType(asset.mimeType ?? null);
        setMostrarMuestras(false);
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
      }
    } catch {
      Alert.alert(
        'Cámara no disponible',
        'No se pudo abrir la cámara en este dispositivo. Puedes usar "Elegir foto".'
      );
    } finally {
      setTimeout(() => pausarBloqueoPorSistema(false), 1000);
    }
  };

  const aplicarUrlManual = () => {
    const limpia = urlManual.trim();
    if (!limpia || (!limpia.startsWith('http://') && !limpia.startsWith('https://'))) {
      Alert.alert(
        'Enlace no válido',
        'Pega un enlace de imagen que comience con https://'
      );
      return;
    }
    setImagenUri(limpia);
    setImagenMimeType(null);
    setMostrarUrlInput(false);
    setUrlManual('');
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const handleGuardar = async () => {
    const nombreLimpio = nombre.trim();
    const precioNumerico = Number(precio.trim().replace(',', '.'));

    if (!nombreLimpio) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      Alert.alert('Falta el nombre', 'Escribe el nombre del producto para guardarlo.');
      return;
    }

    if (!precio.trim() || !Number.isFinite(precioNumerico) || precioNumerico <= 0) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      Alert.alert('Precio inválido', 'Ingresa un precio mayor que cero (ejemplo: 4.50).');
      return;
    }

    await onSave({
      nombre: nombreLimpio,
      tipo,
      precio: precioNumerico,
      imagenUri,
      imagenMimeType,
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}
        >
          <View
            style={[
              styles.sheet,
              { paddingBottom: Math.max(insets.bottom, 20) + 8 },
            ]}
          >
            <View style={styles.handle} />

            {/* Encabezado del modal */}
            <View style={styles.header}>
              <View style={styles.headerText}>
                <Text style={styles.title}>
                  {productoEditando ? 'Editar producto' : 'Nuevo producto'}
                </Text>
                <Text style={styles.subtitle}>
                  Agrega una foto y completa los datos
                </Text>
              </View>

              <AnimatedPressable
                style={styles.closeButton}
                haptic="light"
                onPress={onClose}
                disabled={guardando}
                accessibilityRole="button"
                accessibilityLabel="Cerrar formulario"
              >
                <Ionicons name="close" size={24} color={IOS_COLORS.textPrimary} />
              </AnimatedPressable>
            </View>

            <ScrollView
              ref={scrollRef}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={{
                paddingBottom:
                  Platform.OS === 'android' && keyboardHeight > 0
                    ? Math.min(keyboardHeight * 0.45, 140)
                    : 8,
              }}
            >
              {/* Sección de foto del producto */}
              <Text style={styles.label}>Foto del producto</Text>
              <View style={styles.photoCard}>
                <ProductImage
                  uri={imagenUri}
                  productName={nombre || productoEditando?.nombre}
                  size={108}
                  borderRadius={IOS_RADIUS.lg}
                  accessibilityLabel="Vista previa de la foto del producto"
                />

                <View style={styles.photoActions}>
                  <AnimatedPressable
                    style={styles.photoPrimaryBtn}
                    haptic="light"
                    onPress={elegirDeGaleria}
                    disabled={guardando}
                  >
                    <Ionicons
                      name="images-outline"
                      size={20}
                      color={IOS_COLORS.primaryDark}
                    />
                    <Text style={styles.photoPrimaryBtnText}>Elegir foto</Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={styles.photoSecondaryBtn}
                    haptic="light"
                    onPress={tomarFoto}
                    disabled={guardando}
                  >
                    <Ionicons
                      name="camera-outline"
                      size={20}
                      color={IOS_COLORS.textPrimary}
                    />
                    <Text style={styles.photoSecondaryBtnText}>Tomar foto</Text>
                  </AnimatedPressable>
                </View>
              </View>

              {/* Opciones rápidas: pegar enlace de Google o quitar foto */}
              <View style={styles.photoExtraRow}>
                <AnimatedPressable
                  style={styles.sampleToggleBtn}
                  haptic="selection"
                  onPress={() => {
                    setMostrarUrlInput((prev) => !prev);
                    setMostrarMuestras(false);
                  }}
                  disabled={guardando}
                >
                  <Ionicons
                    name="link-outline"
                    size={19}
                    color={IOS_COLORS.primary}
                  />
                  <Text style={styles.sampleToggleText}>
                    {mostrarUrlInput ? 'Cerrar enlace' : 'Pegar enlace'}
                  </Text>
                </AnimatedPressable>

                {imagenUri ? (
                  <AnimatedPressable
                    style={styles.removePhotoBtn}
                    haptic="light"
                    onPress={() => {
                      setImagenUri(null);
                      setImagenMimeType(null);
                    }}
                    disabled={guardando}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={19}
                      color={IOS_COLORS.danger}
                    />
                    <Text style={styles.removePhotoText}>Quitar foto</Text>
                  </AnimatedPressable>
                ) : (
                  <AnimatedPressable
                    style={styles.autoPhotoBtn}
                    haptic="selection"
                    onPress={() => {
                      setMostrarMuestras((prev) => !prev);
                      setMostrarUrlInput(false);
                    }}
                    disabled={guardando}
                  >
                    <Ionicons
                      name="sparkles-outline"
                      size={19}
                      color={IOS_COLORS.accentDark}
                    />
                    <Text style={styles.autoPhotoText}>
                      {mostrarMuestras ? 'Ocultar IA' : 'Fotos IA'}
                    </Text>
                  </AnimatedPressable>
                )}
              </View>

              {mostrarUrlInput && (
                <View style={styles.sampleGalleryBox}>
                  <Text style={styles.sampleGalleryTitle}>
                    Pega el enlace de la imagen del producto:
                  </Text>
                  <TextInput
                    style={styles.input}
                    placeholder="https://..."
                    placeholderTextColor={IOS_COLORS.textTertiary}
                    value={urlManual}
                    onChangeText={setUrlManual}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                  />
                  <AnimatedPressable
                    style={[styles.photoPrimaryBtn, { marginTop: 10 }]}
                    haptic="light"
                    onPress={aplicarUrlManual}
                  >
                    <Ionicons
                      name="checkmark-outline"
                      size={20}
                      color={IOS_COLORS.primaryDark}
                    />
                    <Text style={styles.photoPrimaryBtnText}>Usar esta imagen</Text>
                  </AnimatedPressable>
                </View>
              )}

              {mostrarMuestras && (
                <View style={styles.sampleGalleryBox}>
                  <Text style={styles.sampleGalleryTitle}>
                    Toca una imagen para usarla:
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.sampleGalleryList}
                  >
                    {SAMPLE_PRODUCT_IMAGES.map((muestra) => {
                      const seleccionada = imagenUri === muestra.key;
                      return (
                        <AnimatedPressable
                          key={muestra.id}
                          style={[
                            styles.sampleItem,
                            seleccionada && styles.sampleItemSelected,
                          ]}
                          haptic="selection"
                          onPress={() => {
                            setImagenUri(muestra.key);
                            setImagenMimeType(null);
                          }}
                        >
                          <ProductImage
                            uri={muestra.key}
                            size={68}
                            borderRadius={14}
                          />
                          <Text
                            style={[
                              styles.sampleItemLabel,
                              seleccionada && styles.sampleItemLabelSelected,
                            ]}
                            numberOfLines={2}
                          >
                            {muestra.label}
                          </Text>
                        </AnimatedPressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {/* Nombre del producto */}
              <Text style={styles.label}>Nombre del producto</Text>
              <TextInput
                style={styles.input}
                placeholder="Ej. Arroz, azúcar, gaseosa..."
                placeholderTextColor={IOS_COLORS.textTertiary}
                value={nombre}
                onChangeText={setNombre}
                onFocus={() => desplazarAlCampo(false)}
                maxLength={100}
                returnKeyType="next"
                editable={!guardando}
              />

              {/* Tipo de venta */}
              <Text style={styles.label}>Tipo de venta</Text>
              <View style={styles.typeRow}>
                <AnimatedPressable
                  style={[
                    styles.typeOption,
                    tipo === 'unidad' && styles.typeOptionSelected,
                  ]}
                  haptic="selection"
                  onPress={() => setTipo('unidad')}
                  disabled={guardando}
                >
                  <Ionicons
                    name="pricetag-outline"
                    size={20}
                    color={
                      tipo === 'unidad'
                        ? IOS_COLORS.primaryDark
                        : IOS_COLORS.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.typeOptionText,
                      tipo === 'unidad' && styles.typeOptionTextSelected,
                    ]}
                  >
                    Por unidad
                  </Text>
                </AnimatedPressable>

                <AnimatedPressable
                  style={[
                    styles.typeOption,
                    tipo === 'kilo' && styles.typeOptionSelected,
                  ]}
                  haptic="selection"
                  onPress={() => setTipo('kilo')}
                  disabled={guardando}
                >
                  <Ionicons
                    name="scale-outline"
                    size={20}
                    color={
                      tipo === 'kilo'
                        ? IOS_COLORS.primaryDark
                        : IOS_COLORS.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.typeOptionText,
                      tipo === 'kilo' && styles.typeOptionTextSelected,
                    ]}
                  >
                    Por kilo
                  </Text>
                </AnimatedPressable>
              </View>

              {/* Precio */}
              <Text style={styles.label}>
                Precio {tipo === 'kilo' ? 'por kilo' : 'por unidad'}
              </Text>
              <View style={styles.priceInputBox}>
                <Text style={styles.currency}>S/</Text>
                <TextInput
                  style={styles.priceInput}
                  placeholder="0.00"
                  placeholderTextColor={IOS_COLORS.textTertiary}
                  value={precio}
                  onChangeText={(texto) =>
                    setPrecio(texto.replace(/[^0-9.,]/g, ''))
                  }
                  onFocus={() => desplazarAlCampo(true)}
                  keyboardType={
                    Platform.OS === 'ios' ? 'decimal-pad' : 'numeric'
                  }
                  inputMode="decimal"
                  editable={!guardando}
                />
              </View>

              {/* Botón principal Guardar */}
              <AnimatedPressable
                style={[styles.saveButton, guardando && styles.saveButtonDisabled]}
                haptic="medium"
                onPress={handleGuardar}
                disabled={guardando}
              >
                {guardando ? (
                  <View style={styles.savingRow}>
                    <ActivityIndicator color={IOS_COLORS.textOnPrimary} />
                    <Text style={styles.saveButtonText}>Guardando...</Text>
                  </View>
                ) : (
                  <View style={styles.savingRow}>
                    <Ionicons
                      name="checkmark-circle-outline"
                      size={22}
                      color={IOS_COLORS.textOnPrimary}
                    />
                    <Text style={styles.saveButtonText}>
                      {productoEditando ? 'Guardar cambios' : 'Guardar producto'}
                    </Text>
                  </View>
                )}
              </AnimatedPressable>

              {/* Botón Cancelar grande y claro */}
              <AnimatedPressable
                style={styles.cancelButton}
                haptic="light"
                onPress={onClose}
                disabled={guardando}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </AnimatedPressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: IOS_COLORS.overlay,
    justifyContent: 'flex-end',
  },
  keyboardView: {
    justifyContent: 'flex-end',
    maxHeight: '94%',
  },
  sheet: {
    flexShrink: 1,
    backgroundColor: IOS_COLORS.surface,
    borderTopLeftRadius: IOS_RADIUS.xl,
    borderTopRightRadius: IOS_RADIUS.xl,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: IOS_COLORS.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerText: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    color: IOS_COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    marginTop: 3,
  },
  closeButton: {
    width: IOS_TOUCH.minHeight,
    height: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.full,
    backgroundColor: IOS_COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  photoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.background,
    borderRadius: IOS_RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    gap: 14,
  },
  photoActions: {
    flex: 1,
    gap: 10,
  },
  photoPrimaryBtn: {
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  photoPrimaryBtnText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '700',
  },
  photoSecondaryBtn: {
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.surface,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  photoSecondaryBtnText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  photoExtraRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  sampleToggleBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.primaryTint,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  sampleToggleText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 15,
    fontWeight: '700',
  },
  autoPhotoBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.accentSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  autoPhotoText: {
    color: IOS_COLORS.accentDark,
    fontSize: 15,
    fontWeight: '700',
  },
  removePhotoBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 10,
  },
  removePhotoText: {
    color: IOS_COLORS.danger,
    fontSize: 15,
    fontWeight: '700',
  },
  sampleGalleryBox: {
    marginTop: 12,
    backgroundColor: IOS_COLORS.background,
    borderRadius: IOS_RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  sampleGalleryTitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  sampleGalleryList: {
    gap: 10,
    paddingRight: 6,
  },
  sampleItem: {
    width: 84,
    alignItems: 'center',
    padding: 6,
    borderRadius: IOS_RADIUS.md,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: IOS_COLORS.surface,
  },
  sampleItemSelected: {
    borderColor: IOS_COLORS.primary,
    backgroundColor: IOS_COLORS.primaryTint,
  },
  sampleItemLabel: {
    color: IOS_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 6,
  },
  sampleItemLabelSelected: {
    color: IOS_COLORS.primaryDark,
    fontWeight: '700',
  },
  input: {
    height: IOS_TOUCH.inputHeight,
    borderRadius: IOS_RADIUS.sm,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    paddingHorizontal: 16,
    color: IOS_COLORS.textPrimary,
    backgroundColor: IOS_COLORS.background,
    fontSize: 17,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  typeOption: {
    flex: 1,
    minHeight: IOS_TOUCH.buttonHeight,
    borderRadius: IOS_RADIUS.sm,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    backgroundColor: IOS_COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  typeOptionSelected: {
    backgroundColor: IOS_COLORS.primarySoft,
    borderColor: IOS_COLORS.primary,
  },
  typeOptionText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  typeOptionTextSelected: {
    color: IOS_COLORS.primaryDark,
  },
  priceInputBox: {
    height: IOS_TOUCH.inputHeight,
    borderRadius: IOS_RADIUS.sm,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    backgroundColor: IOS_COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  currency: {
    color: IOS_COLORS.primary,
    fontWeight: '800',
    fontSize: 19,
    marginRight: 10,
  },
  priceInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    textAlignVertical: 'center',
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  saveButton: {
    height: IOS_TOUCH.primaryButtonHeight,
    borderRadius: IOS_RADIUS.md,
    backgroundColor: IOS_COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    shadowColor: IOS_COLORS.primary,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  saveButtonDisabled: {
    opacity: 0.65,
  },
  savingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  saveButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  cancelButton: {
    minHeight: IOS_TOUCH.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    borderRadius: IOS_RADIUS.sm,
  },
  cancelButtonText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
});
