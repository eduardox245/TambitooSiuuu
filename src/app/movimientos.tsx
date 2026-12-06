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
import * as Haptics from 'expo-haptics';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import { supabase } from '@/lib/supabase';

type Movimiento = {
  id: string;
  tipo: 'ingreso' | 'gasto';
  descripcion: string;
  monto: number;
  fecha: string;
};

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const fechaBonita = (fecha: string) => {
  if (!fecha) return '';
  const fechaNormalizada = fecha.includes('T') ? fecha : fecha.replace(' ', 'T');
  const date = new Date(
    fechaNormalizada.includes('Z') || /[+-]\d{2}:\d{2}$/.test(fechaNormalizada)
      ? fechaNormalizada
      : `${fechaNormalizada}-05:00`
  );
  if (Number.isNaN(date.getTime())) return fecha;

  return date.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export default function MovimientosScreen() {
  const insets = useSafeAreaInsets();

  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [guardando, setGuardando] = useState(false);

  const obtenerMovimientos = useCallback(async () => {
    try {
      const {
        data: { user },
        error: usuarioError,
      } = await supabase.auth.getUser();

      if (usuarioError || !user) {
        throw new Error('No se encontró una sesión activa.');
      }

      const [abonosRes, gastosRes] = await Promise.all([
        supabase
          .from('abonos')
          .select('id, monto, fecha_abono, observacion, deudor_id')
          .eq('owner_id', user.id)
          .order('fecha_abono', { ascending: false }),
        supabase
          .from('movimientos')
          .select('id, tipo, descripcion, monto, fecha_movimiento')
          .eq('owner_id', user.id)
          .order('fecha_movimiento', { ascending: false }),
      ]);

      if (abonosRes.error) throw abonosRes.error;
      if (gastosRes.error) throw gastosRes.error;

      const clientesRes = await supabase
        .from('deudores')
        .select('id, nombre')
        .eq('owner_id', user.id);

      if (clientesRes.error) throw clientesRes.error;

      const nombres = new Map<number, string>();
      (clientesRes.data || []).forEach((c: any) => nombres.set(c.id, c.nombre));

      const ingresos: Movimiento[] = (abonosRes.data || []).map((abono: any) => ({
        id: `abono-${abono.id}`,
        tipo: 'ingreso',
        descripcion: `Abono de ${nombres.get(abono.deudor_id) || 'Cliente'}${
          abono.observacion ? ` - ${abono.observacion}` : ''
        }`,
        monto: Number(abono.monto),
        fecha: abono.fecha_abono,
      }));

      const gastos: Movimiento[] = (gastosRes.data || []).map((gasto: any) => ({
        id: `gasto-${gasto.id}`,
        tipo: 'gasto',
        descripcion: gasto.descripcion,
        monto: Number(gasto.monto),
        fecha: gasto.fecha_movimiento,
      }));

      const todos = [...ingresos, ...gastos].sort(
        (a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
      );

      setMovimientos(todos);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.message || 'No se pudieron cargar los movimientos.'
      );
    } finally {
      setCargando(false);
      setActualizando(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await obtenerMovimientos();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerMovimientos]);

  const totalIngresos = useMemo(
    () =>
      movimientos
        .filter((m) => m.tipo === 'ingreso')
        .reduce((total, m) => total + m.monto, 0),
    [movimientos]
  );

  const totalGastos = useMemo(
    () =>
      movimientos
        .filter((m) => m.tipo === 'gasto')
        .reduce((total, m) => total + m.monto, 0),
    [movimientos]
  );

  const balance = totalIngresos - totalGastos;

  const registrarGasto = async () => {
    const montoNumerico = Number(monto.replace(',', '.'));
    if (!descripcion.trim()) {
      Alert.alert('Falta el motivo', 'Escribe en qué se realizó el gasto.');
      return;
    }
    if (!monto.trim() || !Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto mayor a cero.');
      return;
    }

    try {
      setGuardando(true);
      const {
        data: { user },
        error: usuarioError,
      } = await supabase.auth.getUser();

      if (usuarioError || !user) {
        throw new Error('No se encontró una sesión activa.');
      }

      const { error } = await supabase.from('movimientos').insert({
        tipo: 'gasto',
        descripcion: descripcion.trim(),
        monto: montoNumerico,
        owner_id: user.id,
      });

      if (error) throw error;

      setModalVisible(false);
      setDescripcion('');
      setMonto('');
      setActualizando(true);
      await obtenerMovimientos();

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert('¡Gasto registrado!', 'El movimiento se guardó correctamente.');
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert('Error', error?.message || 'No se pudo registrar el gasto.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <IosScreenHeader
        title="Movimientos"
        subtitle="Ingresos y gastos"
        badgeNumber={movimientos.length}
        badgeLabel="Total"
      />

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={styles.loadingText}>Cargando movimientos...</Text>
        </View>
      ) : (
        <ScrollView
          style={styles.body}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              onRefresh={() => {
                setActualizando(true);
                void obtenerMovimientos();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
        >
          {/* Tarjeta de Balance */}
          <View style={styles.balanceCard}>
            <Text style={styles.balanceKicker}>BALANCE ACTUAL</Text>
            <Text style={styles.balanceAmount}>{dinero(balance)}</Text>
            <Text style={styles.balanceDesc}>
              Ingresos menos gastos registrados
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <View style={styles.incomeIcon}>
                <Ionicons
                  name="arrow-down"
                  size={22}
                  color={IOS_COLORS.success}
                />
              </View>
              <Text style={styles.summaryLabel}>Ingresos</Text>
              <Text style={styles.incomeAmount}>{dinero(totalIngresos)}</Text>
            </View>

            <View style={styles.summaryCard}>
              <View style={styles.expenseIcon}>
                <Ionicons name="arrow-up" size={22} color={IOS_COLORS.danger} />
              </View>
              <Text style={styles.summaryLabel}>Gastos</Text>
              <Text style={styles.expenseAmount}>{dinero(totalGastos)}</Text>
            </View>
          </View>

          <AnimatedPressable
            style={styles.addMainButton}
            haptic="medium"
            onPress={() => {
              setDescripcion('');
              setMonto('');
              setModalVisible(true);
            }}
          >
            <Ionicons
              name="add-circle-outline"
              size={24}
              color={IOS_COLORS.textOnPrimary}
            />
            <Text style={styles.addMainButtonText}>Registrar gasto</Text>
          </AnimatedPressable>

          <Text style={styles.sectionTitle}>Historial de movimientos</Text>
          <Text style={styles.sectionSubtitle}>
            Todos tus ingresos y gastos recientes
          </Text>

          {movimientos.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="swap-vertical-outline"
                size={36}
                color={IOS_COLORS.primary}
              />
              <Text style={styles.emptyTitle}>Sin movimientos</Text>
              <Text style={styles.emptyDesc}>
                Cuando registres abonos o gastos, aparecerán aquí.
              </Text>
            </View>
          ) : (
            movimientos.map((m) => {
              const esIngreso = m.tipo === 'ingreso';
              return (
                <View key={m.id} style={styles.movementCard}>
                  <View
                    style={[
                      styles.movementIcon,
                      esIngreso ? styles.incomeIcon : styles.expenseIcon,
                    ]}
                  >
                    <Ionicons
                      name={esIngreso ? 'arrow-down' : 'arrow-up'}
                      size={22}
                      color={esIngreso ? IOS_COLORS.success : IOS_COLORS.danger}
                    />
                  </View>

                  <View style={styles.flex}>
                    <Text style={styles.movementDesc}>{m.descripcion}</Text>
                    <Text style={styles.movementDate}>
                      {fechaBonita(m.fecha)}
                    </Text>
                  </View>

                  <Text
                    style={[
                      styles.movementAmount,
                      esIngreso ? styles.incomeText : styles.expenseText,
                    ]}
                  >
                    {esIngreso ? '+' : '-'}
                    {dinero(m.monto)}
                  </Text>
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Modal Registrar Gasto */}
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
                  <Text style={styles.modalTitle}>Registrar gasto</Text>
                  <Text style={styles.modalSubtitle}>
                    Añade una salida de dinero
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
              >
                <Text style={styles.label}>Descripción</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Ejemplo: Compra de bolsas"
                  placeholderTextColor={IOS_COLORS.textTertiary}
                  value={descripcion}
                  onChangeText={setDescripcion}
                />

                <Text style={styles.label}>Monto (S/)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="0.00"
                  placeholderTextColor={IOS_COLORS.textTertiary}
                  value={monto}
                  onChangeText={setMonto}
                  keyboardType="decimal-pad"
                />

                <AnimatedPressable
                  style={[styles.saveBtn, guardando && styles.disabled]}
                  haptic="medium"
                  onPress={registrarGasto}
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
                      <Text style={styles.saveBtnText}>Guardar gasto</Text>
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
  content: { paddingHorizontal: 20, paddingTop: 6 },
  balanceCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 22,
    marginBottom: 14,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.045,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  balanceKicker: {
    color: IOS_COLORS.primary,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1,
  },
  balanceAmount: {
    color: IOS_COLORS.textPrimary,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    marginTop: 4,
  },
  balanceDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    marginTop: 4,
  },
  summaryRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  summaryCard: {
    flex: 1,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  incomeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  expenseIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  summaryLabel: { color: IOS_COLORS.textSecondary, fontSize: 14, fontWeight: '700' },
  incomeAmount: {
    color: IOS_COLORS.success,
    fontSize: 20,
    fontWeight: '900',
    marginTop: 4,
  },
  expenseAmount: {
    color: IOS_COLORS.danger,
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
    marginBottom: 8,
  },
  addMainButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 18,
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
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    gap: 8,
  },
  emptyTitle: { color: IOS_COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  emptyDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  movementCard: {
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
  movementIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 0,
  },
  movementDesc: { color: IOS_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  movementDate: { color: IOS_COLORS.textTertiary, fontSize: 14, marginTop: 3 },
  movementAmount: { fontSize: 17, fontWeight: '900' },
  incomeText: { color: IOS_COLORS.success },
  expenseText: { color: IOS_COLORS.danger },
  modalOverlay: {
    flex: 1,
    backgroundColor: IOS_COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalKeyboard: { maxHeight: '90%' },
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
