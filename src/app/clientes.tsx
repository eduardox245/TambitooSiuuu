import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import { supabase } from '@/lib/supabase';

type Cliente = {
  id: string;
  nombre: string;
  telefono: string | null;
  fecha_registro: string | null;
  whatsapp_habilitado: boolean;
};

export default function ClientesScreen() {
  const insets = useSafeAreaInsets();

  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroFecha, setFiltroFecha] = useState<'todos' | 'mes'>('todos');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [clienteEditando, setClienteEditando] = useState<Cliente | null>(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');

  const obtenerClientes = useCallback(async () => {
    try {
      const {
        data: { user },
        error: errorUsuario,
      } = await supabase.auth.getUser();

      if (errorUsuario) throw errorUsuario;
      if (!user) {
        Alert.alert(
          'Sesión no encontrada',
          'Inicia sesión para consultar tus clientes.'
        );
        return;
      }

      const { data, error } = await supabase
        .from('deudores')
        .select('id, nombre, telefono, fecha_registro, whatsapp_habilitado')
        .eq('owner_id', user.id)
        .order('nombre', { ascending: true });

      if (error) throw error;
      setClientes((data || []) as Cliente[]);
    } catch (error: any) {
      Alert.alert(
        'No se pudieron cargar',
        error?.message || 'Ocurrió un problema al consultar tus clientes.'
      );
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await obtenerClientes();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerClientes]);

  const abrirNuevoCliente = () => {
    setClienteEditando(null);
    setNombre('');
    setTelefono('');
    setModalVisible(true);
  };

  const abrirEditarCliente = (cliente: Cliente) => {
    setClienteEditando(cliente);
    setNombre(cliente.nombre);
    setTelefono(cliente.telefono || '');
    setModalVisible(true);
  };

  const guardarCliente = async () => {
    const nombreLimpio = nombre.trim();
    const telefonoLimpio = telefono.trim();

    if (!nombreLimpio) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      Alert.alert('Falta el nombre', 'Escribe el nombre del cliente.');
      return;
    }

    if (telefonoLimpio && !/^[0-9+\s()-]{6,20}$/.test(telefonoLimpio)) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      }
      Alert.alert('Teléfono inválido', 'Ingresa un número de teléfono válido.');
      return;
    }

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

      if (clienteEditando) {
        const { error } = await supabase
          .from('deudores')
          .update({
            nombre: nombreLimpio,
            telefono: telefonoLimpio || null,
          })
          .eq('id', clienteEditando.id)
          .eq('owner_id', user.id);

        if (error) throw error;
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        Alert.alert('Cambios guardados', `"${nombreLimpio}" se actualizó correctamente.`);
      } else {
        const { error } = await supabase.from('deudores').insert({
          nombre: nombreLimpio,
          telefono: telefonoLimpio || null,
          fecha_registro: new Date().toISOString(),
          whatsapp_habilitado: false,
          owner_id: user.id,
        });

        if (error) throw error;
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        Alert.alert('Cliente guardado', `"${nombreLimpio}" se agregó a tu lista.`);
      }

      setModalVisible(false);
      setRefrescando(true);
      await obtenerClientes();
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert('No se pudo guardar', error?.message || 'Inténtalo nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  const confirmarEliminar = (cliente: Cliente) => {
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }
    Alert.alert(
      'Eliminar cliente',
      `¿Estás seguro de eliminar a "${cliente.nombre}"?`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Sí, eliminar',
          style: 'destructive',
          onPress: () => void eliminarCliente(cliente),
        },
      ]
    );
  };

  const eliminarCliente = async (cliente: Cliente) => {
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
        .from('deudores')
        .delete()
        .eq('id', cliente.id)
        .eq('owner_id', user.id);

      if (error) throw error;

      setClientes((actuales) => actuales.filter((item) => item.id !== cliente.id));
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert('Cliente eliminado', `"${cliente.nombre}" fue retirado de tu lista.`);
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo eliminar',
        error?.message ||
          'Comprueba si este cliente tiene compras o deudas registradas.'
      );
    }
  };

  const clientesFiltrados = useMemo(() => {
    const ahora = new Date();
    const texto = busqueda.trim().toLowerCase();

    return clientes.filter((cliente) => {
      const coincideBusqueda =
        !texto ||
        cliente.nombre.toLowerCase().includes(texto) ||
        (cliente.telefono || '').includes(texto);

      let coincideFecha = true;
      if (filtroFecha === 'mes') {
        if (!cliente.fecha_registro) {
          coincideFecha = false;
        } else {
          const fechaCliente = new Date(cliente.fecha_registro);
          coincideFecha =
            fechaCliente.getMonth() === ahora.getMonth() &&
            fechaCliente.getFullYear() === ahora.getFullYear();
        }
      }

      return coincideBusqueda && coincideFecha;
    });
  }, [clientes, busqueda, filtroFecha]);

  const formatearFecha = (fecha: string | null) => {
    if (!fecha) return 'Sin fecha';
    const fechaObj = new Date(fecha);
    if (Number.isNaN(fechaObj.getTime())) return 'Sin fecha';
    return fechaObj.toLocaleDateString('es-PE', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  };

  const listHeader = (
    <View>
      <Text style={styles.sectionTitle}>Mis clientes</Text>
      <Text style={styles.sectionSubtitle}>
        Personas registradas en tu negocio
      </Text>

      <AnimatedPressable
        style={styles.addMainButton}
        haptic="medium"
        onPress={abrirNuevoCliente}
      >
        <Ionicons
          name="person-add-outline"
          size={22}
          color={IOS_COLORS.textOnPrimary}
        />
        <Text style={styles.addMainButtonText}>Agregar cliente</Text>
      </AnimatedPressable>

      <View style={styles.filterRow}>
        <AnimatedPressable
          style={[
            styles.filterButton,
            filtroFecha === 'todos' && styles.filterButtonSelected,
          ]}
          haptic="selection"
          onPress={() => setFiltroFecha('todos')}
        >
          <Ionicons
            name="people-outline"
            size={18}
            color={
              filtroFecha === 'todos'
                ? IOS_COLORS.primaryDark
                : IOS_COLORS.textSecondary
            }
          />
          <Text
            style={[
              styles.filterText,
              filtroFecha === 'todos' && styles.filterTextSelected,
            ]}
          >
            Todos
          </Text>
        </AnimatedPressable>

        <AnimatedPressable
          style={[
            styles.filterButton,
            filtroFecha === 'mes' && styles.filterButtonSelected,
          ]}
          haptic="selection"
          onPress={() => setFiltroFecha('mes')}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color={
              filtroFecha === 'mes'
                ? IOS_COLORS.primaryDark
                : IOS_COLORS.textSecondary
            }
          />
          <Text
            style={[
              styles.filterText,
              filtroFecha === 'mes' && styles.filterTextSelected,
            ]}
          >
            Este mes
          </Text>
        </AnimatedPressable>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <IosScreenHeader
          title="Clientes"
          subtitle="Administra tus clientes"
          badgeNumber={clientes.length}
          badgeLabel="Total"
        />

        <View style={styles.bodyContainer}>
          <View style={styles.searchWrapper}>
            <View style={styles.searchBox}>
              <Ionicons name="search" size={20} color={IOS_COLORS.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar cliente o teléfono..."
                placeholderTextColor={IOS_COLORS.textTertiary}
                value={busqueda}
                onChangeText={setBusqueda}
                returnKeyType="search"
                autoCorrect={false}
              />
              {busqueda.length > 0 && (
                <AnimatedPressable
                  style={styles.clearBtn}
                  haptic="light"
                  onPress={() => setBusqueda('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <Ionicons
                    name="close-circle"
                    size={24}
                    color={IOS_COLORS.textTertiary}
                  />
                </AnimatedPressable>
              )}
            </View>
          </View>

          <FlatList
            data={cargando ? [] : clientesFiltrados}
            keyExtractor={(item) => String(item.id)}
            ListHeaderComponent={listHeader}
          ListEmptyComponent={
            cargando ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="large" color={IOS_COLORS.primary} />
                <Text style={styles.loadingText}>Cargando clientes...</Text>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBox}>
                  <Ionicons
                    name="people-outline"
                    size={36}
                    color={IOS_COLORS.primary}
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {busqueda || filtroFecha === 'mes'
                    ? 'No encontramos resultados'
                    : 'Aún no tienes clientes'}
                </Text>
                <Text style={styles.emptyDesc}>
                  {busqueda || filtroFecha === 'mes'
                    ? 'Prueba con otro nombre o cambia el filtro.'
                    : 'Agrega tu primer cliente para llevar el control de sus cuentas.'}
                </Text>
                {!busqueda && filtroFecha === 'todos' && (
                  <AnimatedPressable
                    style={styles.emptyBtn}
                    haptic="medium"
                    onPress={abrirNuevoCliente}
                  >
                    <Ionicons
                      name="person-add-outline"
                      size={20}
                      color={IOS_COLORS.textOnPrimary}
                    />
                    <Text style={styles.emptyBtnText}>Agregar primer cliente</Text>
                  </AnimatedPressable>
                )}
              </View>
            )
          }
          renderItem={({ item, index }) => (
            <Animated.View
              entering={FadeInDown.delay(Math.min(index, 8) * 40)
                .duration(300)
                .springify()
                .damping(20)}
              style={styles.clientCard}
            >
              <View style={styles.clientTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {item.nombre.charAt(0).toUpperCase()}
                  </Text>
                </View>

                <View style={styles.clientInfo}>
                  <Text style={styles.clientName}>{item.nombre}</Text>
                  <View style={styles.phoneRow}>
                    <Ionicons
                      name="call-outline"
                      size={16}
                      color={IOS_COLORS.textSecondary}
                    />
                    <Text style={styles.clientPhone}>
                      {item.telefono || 'Sin teléfono'}
                    </Text>
                  </View>
                  <Text style={styles.clientDate}>
                    Registrado: {formatearFecha(item.fecha_registro)}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.actionsRow}>
                <AnimatedPressable
                  style={styles.editBtn}
                  haptic="light"
                  onPress={() => abrirEditarCliente(item)}
                >
                  <Ionicons
                    name="create-outline"
                    size={20}
                    color={IOS_COLORS.primaryDark}
                  />
                  <Text style={styles.editBtnText}>Editar</Text>
                </AnimatedPressable>

                <AnimatedPressable
                  style={styles.deleteBtn}
                  haptic="light"
                  onPress={() => confirmarEliminar(item)}
                >
                  <Ionicons
                    name="trash-outline"
                    size={20}
                    color={IOS_COLORS.danger}
                  />
                  <Text style={styles.deleteBtnText}>Eliminar</Text>
                </AnimatedPressable>
              </View>
            </Animated.View>
          )}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => {
                setRefrescando(true);
                void obtenerClientes();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
          keyboardDismissMode="on-drag"
        />
        </View>

        {/* Modal accesible para crear/editar cliente */}
        <Modal
          visible={modalVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.modalKeyboard}
            >
              <View
                style={[
                  styles.modalSheet,
                  { paddingBottom: Math.max(insets.bottom, 20) + 8 },
                ]}
              >
                <View style={styles.modalHandle} />

                <View style={styles.modalHeader}>
                  <View style={styles.flex}>
                    <Text style={styles.modalTitle}>
                      {clienteEditando ? 'Editar cliente' : 'Nuevo cliente'}
                    </Text>
                    <Text style={styles.modalSubtitle}>
                      Completa los datos de tu cliente
                    </Text>
                  </View>

                  <AnimatedPressable
                    style={styles.closeBtn}
                    haptic="light"
                    onPress={() => setModalVisible(false)}
                    disabled={guardando}
                  >
                    <Ionicons name="close" size={24} color={IOS_COLORS.textPrimary} />
                  </AnimatedPressable>
                </View>

                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                  bounces={false}
                >
                  <Text style={styles.label}>Nombre del cliente</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. Juan Pérez"
                    placeholderTextColor={IOS_COLORS.textTertiary}
                    value={nombre}
                    onChangeText={setNombre}
                    maxLength={100}
                    autoCapitalize="words"
                  />

                  <Text style={styles.label}>Teléfono (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. 987654321"
                    placeholderTextColor={IOS_COLORS.textTertiary}
                    value={telefono}
                    onChangeText={setTelefono}
                    keyboardType="phone-pad"
                    maxLength={20}
                  />

                  <AnimatedPressable
                    style={[styles.saveBtn, guardando && styles.disabled]}
                    haptic="medium"
                    onPress={guardarCliente}
                    disabled={guardando}
                  >
                    {guardando ? (
                      <ActivityIndicator color={IOS_COLORS.textOnPrimary} />
                    ) : (
                      <>
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={22}
                          color={IOS_COLORS.textOnPrimary}
                        />
                        <Text style={styles.saveBtnText}>
                          {clienteEditando ? 'Guardar cambios' : 'Guardar cliente'}
                        </Text>
                      </>
                    )}
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={styles.cancelBtn}
                    haptic="light"
                    onPress={() => setModalVisible(false)}
                    disabled={guardando}
                  >
                    <Text style={styles.cancelBtnText}>Cancelar</Text>
                  </AnimatedPressable>
                </ScrollView>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: IOS_COLORS.background },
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
  clearBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 22,
  },
  sectionSubtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    marginTop: 3,
    marginBottom: 14,
  },
  addMainButton: {
    height: IOS_TOUCH.primaryButtonHeight,
    borderRadius: IOS_RADIUS.md,
    backgroundColor: IOS_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 14,
  },
  addMainButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  filterButton: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.surface,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  filterButtonSelected: {
    backgroundColor: IOS_COLORS.primarySoft,
    borderColor: IOS_COLORS.primary,
  },
  filterText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  filterTextSelected: {
    color: IOS_COLORS.primaryDark,
  },
  loadingBox: {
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
  emptyDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 8,
  },
  emptyBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: IOS_COLORS.primary,
    borderRadius: IOS_RADIUS.md,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyBtnText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  clientCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 16,
    marginBottom: 14,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.045,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  clientTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: IOS_COLORS.primary,
    fontSize: 24,
    fontWeight: '800',
  },
  clientInfo: {
    flex: 1,
    marginLeft: 14,
    gap: 4,
  },
  clientName: {
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  clientPhone: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '500',
  },
  clientDate: {
    color: IOS_COLORS.textTertiary,
    fontSize: 14,
  },
  divider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  editBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.background,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editBtnText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  deleteBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderRadius: IOS_RADIUS.sm,
    backgroundColor: IOS_COLORS.dangerSoft,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteBtnText: {
    color: IOS_COLORS.danger,
    fontSize: 16,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: IOS_COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalKeyboard: {
    justifyContent: 'flex-end',
    maxHeight: '90%',
  },
  modalSheet: {
    backgroundColor: IOS_COLORS.surface,
    borderTopLeftRadius: IOS_RADIUS.xl,
    borderTopRightRadius: IOS_RADIUS.xl,
    paddingHorizontal: 22,
    paddingTop: 12,
  },
  modalHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: IOS_COLORS.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 24,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    marginTop: 3,
  },
  closeBtn: {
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
  saveBtn: {
    height: IOS_TOUCH.primaryButtonHeight,
    borderRadius: IOS_RADIUS.md,
    backgroundColor: IOS_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 24,
  },
  saveBtnText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  cancelBtn: {
    minHeight: IOS_TOUCH.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  cancelBtnText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.65,
  },
});
