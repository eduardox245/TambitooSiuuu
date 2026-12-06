import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import { supabase } from '@/lib/supabase';

type Cliente = {
  id: number;
  nombre: string;
};

type Deuda = {
  id: number;
  deudor_id: number;
  producto: string;
  cantidad: string | null;
  precio: number;
  fecha_anotacion: string | null;
};

type Abono = {
  id: number;
  deudor_id: number;
  monto: number;
  fecha_abono: string;
  observacion: string | null;
  deuda_id: number | null;
};

type DeudaConDatos = Deuda & {
  clienteNombre: string;
  abonado: number;
  saldo: number;
};

type AbonoConDatos = Abono & {
  clienteNombre: string;
  productoNombre: string;
};

const moneda = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const formatearFecha = (fecha: string | null) => {
  if (!fecha) return 'Fecha no disponible';

  const coincidencia = fecha.match(
    /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/
  );

  if (coincidencia) {
    const [, anio, mes, dia, hora, minuto] = coincidencia;
    return `${dia}/${mes}/${anio} · ${hora}:${minuto}`;
  }

  const fechaConvertida = new Date(fecha);
  if (Number.isNaN(fechaConvertida.getTime())) return fecha;

  return fechaConvertida.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};

export default function AbonosScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);

  const [deudas, setDeudas] = useState<DeudaConDatos[]>([]);
  const [historial, setHistorial] = useState<AbonoConDatos[]>([]);
  const [busqueda, setBusqueda] = useState('');

  const [modalVisible, setModalVisible] = useState(false);
  const [busquedaModal, setBusquedaModal] = useState('');
  const [deudaSeleccionada, setDeudaSeleccionada] =
    useState<DeudaConDatos | null>(null);
  const [monto, setMonto] = useState('');
  const [observacion, setObservacion] = useState('');
  const [guardando, setGuardando] = useState(false);

  const obtenerDatos = useCallback(async () => {
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        Alert.alert('Sesión no disponible', 'Inicia sesión nuevamente.');
        router.back();
        return;
      }

      const user = authData.user;

      const [clientesResult, deudasResult, abonosResult] = await Promise.all([
        supabase.from('deudores').select('id,nombre').eq('owner_id', user.id),
        supabase
          .from('deudas')
          .select('id,deudor_id,producto,cantidad,precio,fecha_anotacion')
          .eq('owner_id', user.id)
          .order('fecha_anotacion', { ascending: false }),
        supabase
          .from('abonos')
          .select('id,deudor_id,monto,fecha_abono,observacion,deuda_id')
          .eq('owner_id', user.id)
          .order('fecha_abono', { ascending: false }),
      ]);

      if (clientesResult.error) throw clientesResult.error;
      if (deudasResult.error) throw deudasResult.error;
      if (abonosResult.error) throw abonosResult.error;

      const clientes = (clientesResult.data || []) as Cliente[];
      const deudasOriginales = (deudasResult.data || []) as Deuda[];
      const abonosOriginales = (abonosResult.data || []) as Abono[];

      const mapaClientes = new Map<number, string>();
      clientes.forEach((c) => mapaClientes.set(c.id, c.nombre));

      const mapaProductos = new Map<number, string>();
      deudasOriginales.forEach((d) => mapaProductos.set(d.id, d.producto));

      const deudasProcesadas: DeudaConDatos[] = deudasOriginales.map((deuda) => {
        const totalAbonado = abonosOriginales
          .filter((a) => a.deuda_id === deuda.id)
          .reduce((total, a) => total + Number(a.monto || 0), 0);

        const precio = Number(deuda.precio || 0);
        const saldo = Math.max(0, precio - totalAbonado);

        return {
          ...deuda,
          precio,
          clienteNombre: mapaClientes.get(deuda.deudor_id) || 'Cliente',
          abonado: totalAbonado,
          saldo,
        };
      });

      const historialProcesado: AbonoConDatos[] = abonosOriginales.map((abono) => ({
        ...abono,
        monto: Number(abono.monto || 0),
        clienteNombre: mapaClientes.get(abono.deudor_id) || 'Cliente',
        productoNombre: abono.deuda_id
          ? mapaProductos.get(abono.deuda_id) || 'Deuda no disponible'
          : 'Abono anterior sin deuda vinculada',
      }));

      setDeudas(deudasProcesadas);
      setHistorial(historialProcesado);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.message || 'No se pudieron cargar los abonos.'
      );
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, [router]);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await obtenerDatos();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerDatos]);

  const totalAbonado = useMemo(
    () => historial.reduce((t, a) => t + Number(a.monto || 0), 0),
    [historial]
  );

  const deudasPendientes = useMemo(
    () => deudas.filter((d) => d.saldo > 0.009),
    [deudas]
  );

  const totalPendiente = useMemo(
    () => deudasPendientes.reduce((t, d) => t + d.saldo, 0),
    [deudasPendientes]
  );

  const deudasFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return deudasPendientes;
    return deudasPendientes.filter(
      (d) =>
        d.clienteNombre.toLowerCase().includes(texto) ||
        d.producto.toLowerCase().includes(texto)
    );
  }, [deudasPendientes, busqueda]);

  const deudasParaModal = useMemo(() => {
    const texto = busquedaModal.trim().toLowerCase();
    if (!texto) return deudasPendientes;
    return deudasPendientes.filter(
      (d) =>
        d.clienteNombre.toLowerCase().includes(texto) ||
        d.producto.toLowerCase().includes(texto)
    );
  }, [deudasPendientes, busquedaModal]);

  const abrirModal = (deuda?: DeudaConDatos) => {
    setDeudaSeleccionada(deuda ?? null);
    setMonto('');
    setObservacion('');
    setBusquedaModal('');
    setModalVisible(true);
  };

  const cerrarModal = () => {
    if (guardando) return;
    setModalVisible(false);
    setDeudaSeleccionada(null);
    setMonto('');
    setObservacion('');
    setBusquedaModal('');
  };

  const registrarAbono = async () => {
    if (!deudaSeleccionada) {
      Alert.alert('Selecciona una deuda', 'Primero elige una deuda.');
      return;
    }

    const montoNumerico = Number(monto.replace(',', '.'));
    if (!monto.trim() || !Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto mayor a cero.');
      return;
    }

    if (montoNumerico > deudaSeleccionada.saldo + 0.001) {
      Alert.alert(
        'Monto demasiado alto',
        `El saldo pendiente es ${moneda(deudaSeleccionada.saldo)}.`
      );
      return;
    }

    try {
      setGuardando(true);
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        Alert.alert('Sesión no disponible', 'Inicia sesión nuevamente.');
        return;
      }

      const { error } = await supabase.from('abonos').insert({
        deudor_id: deudaSeleccionada.deudor_id,
        deuda_id: deudaSeleccionada.id,
        monto: montoNumerico,
        observacion: observacion.trim() || null,
        owner_id: authData.user.id,
      });

      if (error) throw error;

      const nombreCliente = deudaSeleccionada.clienteNombre;
      cerrarModal();
      setActualizando(true);
      await obtenerDatos();

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert(
        '¡Abono registrado!',
        `Se registró ${moneda(montoNumerico)} para ${nombreCliente}.`
      );
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo registrar',
        error?.message || 'Inténtalo nuevamente.'
      );
    } finally {
      setGuardando(false);
    }
  };

  const verDetalleAbono = (abono: AbonoConDatos) => {
    Alert.alert(
      'Detalle del abono',
      `Cliente: ${abono.clienteNombre}\n\nCompra: ${abono.productoNombre}\n\nMonto: ${moneda(
        abono.monto
      )}\n\nFecha: ${formatearFecha(abono.fecha_abono)}\n\nObservación: ${
        abono.observacion || 'Sin observación'
      }`,
      [{ text: 'Cerrar', style: 'cancel' }]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <IosScreenHeader
        title="Abonos"
        subtitle="Pagos recibidos de clientes"
        badgeNumber={deudasPendientes.length}
        badgeLabel="Pend."
      />

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={styles.loadingText}>Cargando abonos...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              onRefresh={() => {
                setActualizando(true);
                void obtenerDatos();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
        >
          {/* Resumen claro */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryIconGreen}>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={24}
                  color={IOS_COLORS.success}
                />
              </View>
              <Text style={styles.summaryLabel}>Total abonado</Text>
              <Text style={styles.summaryAmountGreen}>
                {moneda(totalAbonado)}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.summaryIconPurple}>
                <Ionicons
                  name="time-outline"
                  size={24}
                  color={IOS_COLORS.primary}
                />
              </View>
              <Text style={styles.summaryLabel}>Por cobrar</Text>
              <Text style={styles.summaryAmountPurple}>
                {moneda(totalPendiente)}
              </Text>
            </View>
          </View>

          {/* Botón grande Registrar abono */}
          <AnimatedPressable
            style={styles.addMainButton}
            haptic="medium"
            onPress={() => abrirModal()}
          >
            <Ionicons
              name="cash-outline"
              size={24}
              color={IOS_COLORS.textOnPrimary}
            />
            <Text style={styles.addMainButtonText}>Registrar nuevo abono</Text>
          </AnimatedPressable>

          {/* Buscador */}
          <View style={styles.searchBox}>
            <Ionicons name="search" size={20} color={IOS_COLORS.textSecondary} />
            <TextInput
              style={styles.searchInput}
              placeholder="Buscar cliente o producto..."
              placeholderTextColor={IOS_COLORS.textTertiary}
              value={busqueda}
              onChangeText={setBusqueda}
              returnKeyType="search"
            />
            {busqueda.length > 0 && (
              <AnimatedPressable
                style={styles.clearBtn}
                haptic="light"
                onPress={() => setBusqueda('')}
              >
                <Ionicons
                  name="close-circle"
                  size={24}
                  color={IOS_COLORS.textTertiary}
                />
              </AnimatedPressable>
            )}
          </View>

          <Text style={styles.sectionTitle}>Deudas pendientes</Text>
          <Text style={styles.sectionSubtitle}>
            Toca &quot;Registrar abono&quot; en cualquier deuda
          </Text>

          {deudasFiltradas.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBox}>
                <Ionicons
                  name={busqueda ? 'search-outline' : 'checkmark-done-outline'}
                  size={34}
                  color={IOS_COLORS.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {busqueda ? 'No encontramos resultados' : '¡Todo al día!'}
              </Text>
              <Text style={styles.emptyDesc}>
                {busqueda
                  ? 'Prueba buscando otro cliente o producto.'
                  : 'No tienes deudas pendientes por cobrar.'}
              </Text>
            </View>
          ) : (
            deudasFiltradas.map((deuda) => (
              <View key={deuda.id} style={styles.debtCard}>
                <View style={styles.debtTop}>
                  <View style={styles.avatar}>
                    <Ionicons
                      name="person-outline"
                      size={22}
                      color={IOS_COLORS.primary}
                    />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.clientName} numberOfLines={1}>
                      {deuda.clienteNombre}
                    </Text>
                    <Text style={styles.productName} numberOfLines={1}>
                      {deuda.producto}
                      {deuda.cantidad ? ` · ${deuda.cantidad}` : ''}
                    </Text>
                  </View>
                  <View style={styles.pendingBadge}>
                    <Text style={styles.pendingBadgeText}>Pendiente</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.amountsRow}>
                  <View style={styles.flex}>
                    <Text style={styles.amountLabel}>Deuda</Text>
                    <Text style={styles.amountValue}>
                      {moneda(deuda.precio)}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.amountLabel}>Abonado</Text>
                    <Text style={styles.paidValue}>
                      {moneda(deuda.abonado)}
                    </Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.amountLabel}>Saldo</Text>
                    <Text style={styles.saldoValue}>
                      {moneda(deuda.saldo)}
                    </Text>
                  </View>
                </View>

                <AnimatedPressable
                  style={styles.debtBtn}
                  haptic="medium"
                  onPress={() => abrirModal(deuda)}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={22}
                    color={IOS_COLORS.textOnPrimary}
                  />
                  <Text style={styles.debtBtnText}>Registrar abono</Text>
                </AnimatedPressable>
              </View>
            ))
          )}

          <Text style={styles.sectionTitle}>Historial de abonos</Text>
          <Text style={styles.sectionSubtitle}>
            Toca un pago para ver su detalle
          </Text>

          {historial.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyDesc}>
                Todavía no tienes abonos registrados.
              </Text>
            </View>
          ) : (
            historial.map((abono) => (
              <AnimatedPressable
                key={abono.id}
                style={styles.historyCard}
                haptic="light"
                onPress={() => verDetalleAbono(abono)}
              >
                <View style={styles.historyIcon}>
                  <Ionicons
                    name="cash-outline"
                    size={22}
                    color={IOS_COLORS.success}
                  />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.historyClient} numberOfLines={1}>
                    {abono.clienteNombre}
                  </Text>
                  <Text style={styles.historyProduct} numberOfLines={1}>
                    {abono.productoNombre}
                  </Text>
                  <Text style={styles.historyDate}>
                    {formatearFecha(abono.fecha_abono)}
                  </Text>
                </View>
                <Text style={styles.historyAmount}>
                  + {moneda(abono.monto)}
                </Text>
              </AnimatedPressable>
            ))
          )}
        </ScrollView>
      )}

      {/* Modal Registrar Abono */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        statusBarTranslucent
        onRequestClose={cerrarModal}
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
                  <Text style={styles.modalTitle}>Registrar abono</Text>
                  <Text style={styles.modalSubtitle}>
                    Anota el pago de tu cliente
                  </Text>
                </View>
                <AnimatedPressable
                  style={styles.closeBtn}
                  haptic="light"
                  onPress={cerrarModal}
                  disabled={guardando}
                >
                  <Ionicons name="close" size={24} color={IOS_COLORS.textPrimary} />
                </AnimatedPressable>
              </View>

              {!deudaSeleccionada ? (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <Text style={styles.label}>Elige la deuda a pagar</Text>
                  <View style={styles.searchBox}>
                    <Ionicons
                      name="search"
                      size={20}
                      color={IOS_COLORS.primary}
                    />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Buscar cliente o producto..."
                      placeholderTextColor={IOS_COLORS.textTertiary}
                      value={busquedaModal}
                      onChangeText={setBusquedaModal}
                    />
                  </View>

                  <View style={{ marginTop: 12 }}>
                    {deudasParaModal.length === 0 ? (
                      <Text style={styles.emptyDesc}>
                        No hay deudas pendientes disponibles.
                      </Text>
                    ) : (
                      deudasParaModal.map((d) => (
                        <AnimatedPressable
                          key={d.id}
                          style={styles.selectDebtCard}
                          haptic="selection"
                          onPress={() => {
                            setDeudaSeleccionada(d);
                            setMonto('');
                          }}
                        >
                          <View style={styles.flex}>
                            <Text style={styles.clientName}>
                              {d.clienteNombre}
                            </Text>
                            <Text style={styles.productName}>{d.producto}</Text>
                          </View>
                          <Text style={styles.saldoValue}>
                            {moneda(d.saldo)}
                          </Text>
                        </AnimatedPressable>
                      ))
                    )}
                  </View>
                </ScrollView>
              ) : (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.selectedDebtBox}>
                    <Text style={styles.clientName}>
                      {deudaSeleccionada.clienteNombre}
                    </Text>
                    <Text style={styles.productName}>
                      {deudaSeleccionada.producto}
                    </Text>
                    <Text style={styles.saldoBig}>
                      Saldo pendiente: {moneda(deudaSeleccionada.saldo)}
                    </Text>
                  </View>

                  <Text style={styles.label}>Monto que paga (S/)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. 10.00"
                    placeholderTextColor={IOS_COLORS.textTertiary}
                    value={monto}
                    onChangeText={setMonto}
                    keyboardType="decimal-pad"
                  />

                  <AnimatedPressable
                    style={styles.payFullBtn}
                    haptic="selection"
                    onPress={() =>
                      setMonto(deudaSeleccionada.saldo.toFixed(2))
                    }
                  >
                    <Ionicons
                      name="checkmark-done-outline"
                      size={20}
                      color={IOS_COLORS.primaryDark}
                    />
                    <Text style={styles.payFullText}>
                      Pagar todo ({moneda(deudaSeleccionada.saldo)})
                    </Text>
                  </AnimatedPressable>

                  <Text style={styles.label}>Observación (opcional)</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Ej. Pagó con Yape o efectivo"
                    placeholderTextColor={IOS_COLORS.textTertiary}
                    value={observacion}
                    onChangeText={setObservacion}
                  />

                  <AnimatedPressable
                    style={[styles.saveBtn, guardando && styles.disabled]}
                    haptic="medium"
                    onPress={registrarAbono}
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
                        <Text style={styles.saveBtnText}>Guardar abono</Text>
                      </>
                    )}
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={styles.cancelBtn}
                    haptic="light"
                    onPress={() => setDeudaSeleccionada(null)}
                    disabled={guardando}
                  >
                    <Text style={styles.cancelBtnText}>
                      Elegir otra deuda
                    </Text>
                  </AnimatedPressable>
                </ScrollView>
              )}
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: IOS_COLORS.background },
  body: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  centerBox: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  loadingText: { color: IOS_COLORS.textSecondary, fontSize: 16, fontWeight: '600' },
  content: { paddingHorizontal: 18, paddingTop: 20 },
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  summaryCard: {
    flex: 1,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  summaryIconGreen: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  summaryIconPurple: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  summaryLabel: { color: IOS_COLORS.textSecondary, fontSize: 14, fontWeight: '700' },
  summaryAmountGreen: {
    color: IOS_COLORS.success,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 4,
  },
  summaryAmountPurple: {
    color: IOS_COLORS.primary,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 4,
  },
  addMainButton: {
    height: IOS_TOUCH.primaryButtonHeight,
    borderRadius: IOS_RADIUS.md,
    backgroundColor: IOS_COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 16,
  },
  addMainButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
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
  clearBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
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
  emptyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  emptyIconBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: { color: IOS_COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  emptyDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 22,
  },
  debtCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  debtTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientName: { color: IOS_COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  productName: { color: IOS_COLORS.textSecondary, fontSize: 15, marginTop: 2 },
  pendingBadge: {
    backgroundColor: IOS_COLORS.accentSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: IOS_RADIUS.full,
  },
  pendingBadgeText: {
    color: IOS_COLORS.accentDark,
    fontSize: 13,
    fontWeight: '800',
  },
  divider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  amountsRow: { flexDirection: 'row', gap: 8 },
  amountLabel: { color: IOS_COLORS.textSecondary, fontSize: 13, fontWeight: '600' },
  amountValue: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 3,
  },
  paidValue: {
    color: IOS_COLORS.success,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 3,
  },
  saldoValue: {
    color: IOS_COLORS.danger,
    fontSize: 17,
    fontWeight: '900',
    marginTop: 3,
  },
  debtBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: IOS_COLORS.primary,
    borderRadius: IOS_RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
  },
  debtBtnText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  historyCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.md,
    padding: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  historyIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyClient: { color: IOS_COLORS.textPrimary, fontSize: 17, fontWeight: '800' },
  historyProduct: { color: IOS_COLORS.textSecondary, fontSize: 15, marginTop: 2 },
  historyDate: { color: IOS_COLORS.textTertiary, fontSize: 13, marginTop: 3 },
  historyAmount: { color: IOS_COLORS.success, fontSize: 17, fontWeight: '900' },
  modalOverlay: {
    flex: 1,
    backgroundColor: IOS_COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalKeyboard: { maxHeight: '92%' },
  modalSheet: {
    backgroundColor: IOS_COLORS.surface,
    borderTopLeftRadius: IOS_RADIUS.xl,
    borderTopRightRadius: IOS_RADIUS.xl,
    paddingHorizontal: 22,
    paddingTop: 12,
    maxHeight: '100%',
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
  modalTitle: { color: IOS_COLORS.textPrimary, fontSize: 24, fontWeight: '800' },
  modalSubtitle: { color: IOS_COLORS.textSecondary, fontSize: 15, marginTop: 3 },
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
    marginTop: 14,
    marginBottom: 8,
  },
  selectDebtCard: {
    backgroundColor: IOS_COLORS.background,
    borderRadius: IOS_RADIUS.md,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    gap: 10,
  },
  selectedDebtBox: {
    backgroundColor: IOS_COLORS.primaryTint,
    borderRadius: IOS_RADIUS.md,
    padding: 16,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  saldoBig: {
    color: IOS_COLORS.danger,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 8,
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
  payFullBtn: {
    minHeight: IOS_TOUCH.minHeight,
    backgroundColor: IOS_COLORS.primarySoft,
    borderRadius: IOS_RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
  },
  payFullText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  saveBtn: {
    height: IOS_TOUCH.primaryButtonHeight,
    backgroundColor: IOS_COLORS.primary,
    borderRadius: IOS_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 22,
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
  disabled: { opacity: 0.65 },
});
