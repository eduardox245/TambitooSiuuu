import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { ProductCard, ProductoItem } from '@/components/product-card';
import { ProductFormData, ProductFormModal } from '@/components/product-form-modal';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import {
  eliminarImagenStorageSiAplica,
  esUriLocal,
  subirImagenProducto,
  sugerirImagenMuestra,
} from '@/lib/product-images';
import { supabase } from '@/lib/supabase';

function esErrorColumnaImagen(error: any): boolean {
  const mensaje = String(error?.message || '').toLowerCase();
  const codigo = String(error?.code || '');
  return codigo === '42703' || (mensaje.includes('imagen_url') && mensaje.includes('does not exist'));
}

type CategoriaFiltro = 'todos' | 'bebidas' | 'frutas' | 'limpieza' | 'abarrotes';

const CATEGORIAS: { id: CategoriaFiltro; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'todos', label: 'Todos', icon: 'apps-outline' },
  { id: 'bebidas', label: 'Bebidas', icon: 'wine-outline' },
  { id: 'frutas', label: 'Frutas y verd.', icon: 'nutrition-outline' },
  { id: 'limpieza', label: 'Limpieza', icon: 'sparkles-outline' },
  { id: 'abarrotes', label: 'Abarrotes', icon: 'basket-outline' },
];

function clasificarProducto(nombre: string): CategoriaFiltro {
  const n = nombre.toLowerCase();
  if (/kola|cola|sprite|pepsi|guarana|cielo|agua|tampico|sporade|sprorade|gatorade|volt|cifrut|chicha|valle|bio|loa|vino|ron|mikes|negra|extasis|zuko|pura vida/.test(n)) {
    return 'bebidas';
  }
  if (/papaya|aji amarillo|alverjita|camote|kion|lechuga|mais|maiz|mango|manzana|olluquito|papa|pera|platano|plátano|ajos|beterraga|cebolla|choclo/.test(n)) {
    return 'frutas';
  }
  if (/jabon|jabón|shampoo|bolivar|clorox|ayudin|lejia|lejía|lavavajilla|opa|patito|poeta|quitasarro|nosotras|dento|cepillo|toallitas|desorante|pons|espiral|superfly|betun|betún|trome/.test(n)) {
    return 'limpieza';
  }
  return 'abarrotes';
}

export default function ProductosScreen() {
  const insets = useSafeAreaInsets();

  const [productos, setProductos] = useState<ProductoItem[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState<CategoriaFiltro>('todos');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [asignandoMuestras, setAsignandoMuestras] = useState(false);
  const [columnaImagenActiva, setColumnaImagenActiva] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [modalSession, setModalSession] = useState(0);
  const [productoEditando, setProductoEditando] = useState<ProductoItem | null>(null);

  const obtenerProductos = useCallback(async () => {
    try {
      const {
        data: { user },
        error: errorUsuario,
      } = await supabase.auth.getUser();

      if (errorUsuario) throw errorUsuario;

      if (!user) {
        Alert.alert(
          'Sesión no encontrada',
          'Inicia sesión para consultar tus productos.'
        );
        return;
      }

      const consultaConImagen = await supabase
        .from('productos')
        .select('id, nombre, tipo, precio, imagen_url')
        .eq('owner_id', user.id)
        .order('nombre', { ascending: true });

      if (consultaConImagen.error) {
        if (esErrorColumnaImagen(consultaConImagen.error)) {
          setColumnaImagenActiva(false);
          const consultaBasica = await supabase
            .from('productos')
            .select('id, nombre, tipo, precio')
            .eq('owner_id', user.id)
            .order('nombre', { ascending: true });

          if (consultaBasica.error) throw consultaBasica.error;
          setProductos((consultaBasica.data || []) as ProductoItem[]);
          return;
        }
        throw consultaConImagen.error;
      }

      setColumnaImagenActiva(true);
      setProductos((consultaConImagen.data || []) as ProductoItem[]);
    } catch (error: any) {
      Alert.alert(
        'No se pudieron cargar',
        error?.message || 'Ocurrió un problema al consultar tus productos.'
      );
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  const cargarProductos = useCallback(
    async (esRefresco = false) => {
      if (esRefresco) {
        setRefrescando(true);
      } else {
        setCargando(true);
      }
      await obtenerProductos();
    },
    [obtenerProductos]
  );

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) {
        await obtenerProductos();
      }
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerProductos]);

  const abrirNuevoProducto = () => {
    setProductoEditando(null);
    setModalSession((n) => n + 1);
    setModalVisible(true);
  };

  const abrirEditarProducto = (producto: ProductoItem) => {
    setProductoEditando(producto);
    setModalSession((n) => n + 1);
    setModalVisible(true);
  };

  const guardarProducto = async (datos: ProductFormData) => {
    try {
      setGuardando(true);

      const {
        data: { user },
        error: errorUsuario,
      } = await supabase.auth.getUser();

      if (errorUsuario) throw errorUsuario;
      if (!user) {
        Alert.alert('Sesión no encontrada', 'Inicia sesión nuevamente.');
        return;
      }

      let imagenFinalUrl: string | null = datos.imagenUri;

      if (imagenFinalUrl && esUriLocal(imagenFinalUrl)) {
        imagenFinalUrl = await subirImagenProducto(
          imagenFinalUrl,
          user.id,
          datos.imagenMimeType
        );
      }

      if (productoEditando) {
        const payloadActualizar: Record<string, unknown> = {
          nombre: datos.nombre,
          tipo: datos.tipo,
          precio: datos.precio,
        };
        if (columnaImagenActiva) {
          payloadActualizar.imagen_url = imagenFinalUrl;
        }

        const { error } = await supabase
          .from('productos')
          .update(payloadActualizar)
          .eq('id', productoEditando.id)
          .eq('owner_id', user.id);

        if (error) throw error;

        if (
          productoEditando.imagen_url &&
          productoEditando.imagen_url !== imagenFinalUrl
        ) {
          void eliminarImagenStorageSiAplica(productoEditando.imagen_url, user.id);
        }

        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        Alert.alert('Cambios guardados', `"${datos.nombre}" se actualizó correctamente.`);
      } else {
        const payloadInsertar: Record<string, unknown> = {
          nombre: datos.nombre,
          tipo: datos.tipo,
          precio: datos.precio,
          owner_id: user.id,
        };
        if (columnaImagenActiva) {
          payloadInsertar.imagen_url = imagenFinalUrl;
        }

        const { error } = await supabase.from('productos').insert(payloadInsertar);

        if (error) throw error;

        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        Alert.alert('Producto guardado', `"${datos.nombre}" se agregó a tu catálogo.`);
      }

      setModalVisible(false);
      await cargarProductos(true);
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo guardar',
        error?.message || 'Verifica tu conexión e inténtalo nuevamente.'
      );
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = (producto: ProductoItem) => {
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    Alert.alert(
      'Eliminar producto',
      `¿Estás seguro de eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: () => void eliminarProducto(producto),
        },
      ]
    );
  };

  const eliminarProducto = async (producto: ProductoItem) => {
    try {
      const {
        data: { user },
        error: errorUsuario,
      } = await supabase.auth.getUser();

      if (errorUsuario) throw errorUsuario;
      if (!user) {
        Alert.alert('Sesión no encontrada', 'Inicia sesión nuevamente.');
        return;
      }

      const { error } = await supabase
        .from('productos')
        .delete()
        .eq('id', producto.id)
        .eq('owner_id', user.id);

      if (error) throw error;

      if (producto.imagen_url) {
        void eliminarImagenStorageSiAplica(producto.imagen_url, user.id);
      }

      setProductos((actuales) =>
        actuales.filter((item) => item.id !== producto.id)
      );

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert('Producto eliminado', `"${producto.nombre}" fue retirado de tu catálogo.`);
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo eliminar',
        error?.message || 'Inténtalo nuevamente.'
      );
    }
  };

  const productosSinImagen = useMemo(
    () => productos.filter((p) => !p.imagen_url),
    [productos]
  );

  const confirmarAsignarMuestras = () => {
    const cantidad = productosSinImagen.length;
    if (cantidad === 0) return;

    Alert.alert(
      'Guardar fotos IA en tus productos',
      `Se guardará la foto IA asignada en ${cantidad} ${
        cantidad === 1 ? 'producto' : 'productos'
      } de tu base de datos. Luego podrás cambiar cualquiera por una foto de tu iPhone.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Guardar fotos IA',
          onPress: () => void asignarFotosMuestra(),
        },
      ]
    );
  };

  const asignarFotosMuestra = async () => {
    try {
      setAsignandoMuestras(true);

      const {
        data: { user },
        error: errorUsuario,
      } = await supabase.auth.getUser();

      if (errorUsuario) throw errorUsuario;
      if (!user) {
        Alert.alert('Sesión no encontrada', 'Inicia sesión nuevamente.');
        return;
      }

      const actualizaciones = productosSinImagen.map((producto) => ({
        id: producto.id,
        url: sugerirImagenMuestra(producto.nombre),
      }));

      for (const item of actualizaciones) {
        const { error } = await supabase
          .from('productos')
          .update({ imagen_url: item.url })
          .eq('id', item.id)
          .eq('owner_id', user.id);

        if (error) throw error;
      }

      const mapaUrls = new Map(actualizaciones.map((item) => [item.id, item.url]));
      setProductos((actuales) =>
        actuales.map((p) =>
          mapaUrls.has(p.id) ? { ...p, imagen_url: mapaUrls.get(p.id) } : p
        )
      );

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert('Catálogo actualizado', 'Se asignaron fotos de muestra a tus productos.');
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudieron asignar las fotos',
        error?.message || 'Verifica tu conexión e inténtalo nuevamente.'
      );
    } finally {
      setAsignandoMuestras(false);
    }
  };

  const productosFiltrados = useMemo(() => {
    const filtro = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      const coincideTexto = !filtro || p.nombre.toLowerCase().includes(filtro);
      const coincideCat =
        categoria === 'todos' || clasificarProducto(p.nombre) === categoria;
      return coincideTexto && coincideCat;
    });
  }, [productos, busqueda, categoria]);

  const listHeader = (
    <View>
      {/* Aviso si aún falta ejecutar la migración SQL */}
      {!columnaImagenActiva && (
        <View style={styles.noticeBanner}>
          <Ionicons
            name="information-circle"
            size={24}
            color={IOS_COLORS.primary}
          />
          <Text style={styles.noticeBannerText}>
            Ejecuta el script SQL <Text style={styles.bold}>productos_imagenes.sql</Text> en Supabase para guardar fotos en tus productos.
          </Text>
        </View>
      )}

      {/* Encabezado de sección + Botón grande Agregar */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleWrap}>
          <Text style={styles.sectionTitle}>Mi catálogo</Text>
          <Text style={styles.sectionSubtitle}>
            Toca una foto o &quot;Editar&quot; para cambiarla
          </Text>
        </View>
      </View>

      <AnimatedPressable
        haptic="medium"
        onPress={abrirNuevoProducto}
        style={styles.addMainWrap}
      >
        <LinearGradient
          colors={['#5D248C', '#8C3AC8']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.addMainButton}
        >
          <Ionicons
            name="add-circle-outline"
            size={24}
            color={IOS_COLORS.textOnPrimary}
          />
          <Text style={styles.addMainButtonText}>Agregar producto</Text>
        </LinearGradient>
      </AnimatedPressable>

      {/* Banner útil para completar fotos de productos antiguos sin imagen */}
      {columnaImagenActiva && productosSinImagen.length > 0 && !busqueda && (
        <View style={styles.sampleBanner}>
          <View style={styles.sampleBannerTop}>
            <View style={styles.sampleBannerIcon}>
              <Ionicons name="sparkles" size={22} color={IOS_COLORS.accentDark} />
            </View>
            <View style={styles.sampleBannerTextWrap}>
              <Text style={styles.sampleBannerTitle}>
                Guardar fotos IA ({productosSinImagen.length})
              </Text>
              <Text style={styles.sampleBannerDesc}>
                Tus productos ya muestran su foto IA. Toca abajo para guardarlas en la base de datos.
              </Text>
            </View>
          </View>

          <AnimatedPressable
            style={styles.sampleBannerBtn}
            haptic="light"
            onPress={confirmarAsignarMuestras}
            disabled={asignandoMuestras}
          >
            {asignandoMuestras ? (
              <ActivityIndicator color={IOS_COLORS.primaryDark} />
            ) : (
              <>
                <Ionicons
                  name="sparkles-outline"
                  size={20}
                  color={IOS_COLORS.primaryDark}
                />
                <Text style={styles.sampleBannerBtnText}>
                  Guardar fotos IA en todos
                </Text>
              </>
            )}
          </AnimatedPressable>
        </View>
      )}
    </View>
  );

  const renderEmpty = () => {
    if (cargando) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={styles.loadingText}>Cargando productos...</Text>
        </View>
      );
    }

    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconBox}>
          <Ionicons
            name={busqueda ? 'search-outline' : 'cube-outline'}
            size={36}
            color={IOS_COLORS.primary}
          />
        </View>

        <Text style={styles.emptyTitle}>
          {busqueda ? 'No encontramos resultados' : 'Aún no tienes productos'}
        </Text>

        <Text style={styles.emptyDescription}>
          {busqueda
            ? 'Intenta escribir otro nombre o limpia el buscador.'
            : 'Agrega tu primer producto con su foto y precio para organizar tu catálogo.'}
        </Text>

        {busqueda ? (
          <AnimatedPressable
            style={styles.emptyButton}
            haptic="light"
            onPress={() => setBusqueda('')}
          >
            <Ionicons
              name="close-circle-outline"
              size={22}
              color={IOS_COLORS.textOnPrimary}
            />
            <Text style={styles.emptyButtonText}>Ver todos los productos</Text>
          </AnimatedPressable>
        ) : (
          <AnimatedPressable
            style={styles.emptyButton}
            haptic="medium"
            onPress={abrirNuevoProducto}
          >
            <Ionicons
              name="add-circle-outline"
              size={22}
              color={IOS_COLORS.textOnPrimary}
            />
            <Text style={styles.emptyButtonText}>Agregar primer producto</Text>
          </AnimatedPressable>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <IosScreenHeader
          title="Productos"
          subtitle="Catálogo de tu negocio"
          badgeNumber={productos.length}
          badgeLabel="Total"
        />

        <View style={styles.bodyContainer}>
          {/* Buscador estilo iOS nativo (fijo fuera del FlatList) */}
          <View style={styles.searchWrapper}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={20} color={IOS_COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar producto..."
                placeholderTextColor={IOS_COLORS.textTertiary}
                value={busqueda}
                onChangeText={setBusqueda}
                returnKeyType="search"
                autoCorrect={false}
              />
              {busqueda.length > 0 && (
                <AnimatedPressable
                  style={styles.clearButton}
                  haptic="light"
                  onPress={() => setBusqueda('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <Ionicons
                    name="close-circle"
                    size={22}
                    color={IOS_COLORS.textTertiary}
                  />
                </AnimatedPressable>
              )}
            </View>

            {/* Chips modernos de filtro por categoría */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
            >
              {CATEGORIAS.map((cat) => {
                const activo = categoria === cat.id;
                return (
                  <AnimatedPressable
                    key={cat.id}
                    haptic="selection"
                    onPress={() => setCategoria(cat.id)}
                  >
                    {activo ? (
                      <LinearGradient
                        colors={['#5D248C', '#8C3AC8']}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.chipActive}
                      >
                        <Ionicons name={cat.icon} size={17} color="#FFFFFF" />
                        <Text style={styles.chipTextActive}>{cat.label}</Text>
                      </LinearGradient>
                    ) : (
                      <View style={styles.chip}>
                        <Ionicons
                          name={cat.icon}
                          size={17}
                          color={IOS_COLORS.textSecondary}
                        />
                        <Text style={styles.chipText}>{cat.label}</Text>
                      </View>
                    )}
                  </AnimatedPressable>
                );
              })}
            </ScrollView>
          </View>

          <FlatList
            data={cargando ? [] : productosFiltrados}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item, index }) => (
              <ProductCard
                producto={item}
                index={index}
                onEdit={abrirEditarProducto}
                onDelete={confirmarEliminar}
                onPressImage={abrirEditarProducto}
              />
            )}
            ListHeaderComponent={listHeader}
            ListEmptyComponent={renderEmpty}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, 24) + 16 },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            refreshControl={
              <RefreshControl
                refreshing={refrescando}
                onRefresh={() => void cargarProductos(true)}
                tintColor={IOS_COLORS.primary}
                colors={[IOS_COLORS.primary]}
              />
            }
          />
        </View>

        <ProductFormModal
          key={`${productoEditando?.id ?? 'nuevo'}-${modalSession}`}
          visible={modalVisible}
          productoEditando={productoEditando}
          guardando={guardando}
          onClose={() => setModalVisible(false)}
          onSave={guardarProducto}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  bodyContainer: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  searchWrapper: {
    paddingHorizontal: 20,
    paddingTop: 2,
    paddingBottom: 12,
    backgroundColor: IOS_COLORS.background,
  },
  listContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  searchBox: {
    height: 48,
    backgroundColor: IOS_COLORS.searchFill,
    borderRadius: 14,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  searchInput: {
    flex: 1,
    color: IOS_COLORS.textPrimary,
    fontSize: 17,
    marginLeft: 10,
  },
  clearButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBanner: {
    marginTop: 14,
    backgroundColor: IOS_COLORS.primarySoft,
    borderRadius: IOS_RADIUS.md,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  noticeBannerText: {
    flex: 1,
    color: IOS_COLORS.primaryDark,
    fontSize: 15,
    lineHeight: 21,
  },
  bold: {
    fontWeight: '800',
  },
  sectionHeader: {
    marginTop: 22,
    marginBottom: 14,
  },
  sectionTitleWrap: {
    gap: 3,
  },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  sectionSubtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
  },
  addMainWrap: {
    marginBottom: 16,
  },
  addMainButton: {
    height: IOS_TOUCH.primaryButtonHeight,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#5D248C',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  chipsRow: {
    gap: 8,
    paddingTop: 12,
    paddingBottom: 2,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: IOS_RADIUS.full,
    backgroundColor: IOS_COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  chipActive: {
    minHeight: 40,
    paddingHorizontal: 15,
    borderRadius: IOS_RADIUS.full,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chipText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  addMainButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  sampleBanner: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    gap: 14,
  },
  sampleBannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sampleBannerIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleBannerTextWrap: {
    flex: 1,
  },
  sampleBannerTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '700',
  },
  sampleBannerDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 20,
    marginTop: 2,
  },
  sampleBannerBtn: {
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.primarySoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 14,
  },
  sampleBannerBtnText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '700',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 56,
    gap: 14,
  },
  loadingText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 28,
    alignItems: 'center',
    marginTop: 8,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  emptyIconBox: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptyDescription: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 8,
  },
  emptyButton: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: IOS_COLORS.primary,
    borderRadius: IOS_RADIUS.md,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontWeight: '800',
    fontSize: 16,
  },
});
