import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { ProductImage } from '@/components/product-image';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import { supabase } from '@/lib/supabase';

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
  monto: number;
  fecha_abono: string;
  observacion: string | null;
};

type Cliente = {
  nombre: string;
  telefono: string | null;
};

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const fechaCompleta = (fecha: string | null) => {
  if (!fecha) return 'Fecha no disponible';
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  return date.toLocaleString('es-PE', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

export default function DetalleDeudaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [deuda, setDeuda] = useState<Deuda | null>(null);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const obtenerDetalle = useCallback(async () => {
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        Alert.alert('Sesión', 'Inicia sesión nuevamente.');
        router.back();
        return;
      }

      const user = authData.user;
      const { data: deudaData, error: deudaError } = await supabase
        .from('deudas')
        .select('id, deudor_id, producto, cantidad, precio, fecha_anotacion')
        .eq('id', Number(id))
        .eq('owner_id', user.id)
        .single();

      if (deudaError || !deudaData) {
        throw new Error('No se pudo encontrar esta deuda.');
      }

      setDeuda(deudaData);

      const { data: clienteData, error: clienteError } = await supabase
        .from('deudores')
        .select('nombre, telefono')
        .eq('id', deudaData.deudor_id)
        .eq('owner_id', user.id)
        .single();

      if (clienteError) {
        throw new Error('No se pudo cargar la información del cliente.');
      }

      setCliente(clienteData);

      const { data: abonosData, error: abonosError } = await supabase
        .from('abonos')
        .select('id, monto, fecha_abono, observacion')
        .eq('deuda_id', deudaData.id)
        .eq('owner_id', user.id)
        .order('fecha_abono', { ascending: false });

      if (abonosError) {
        throw new Error('No se pudieron cargar los abonos.');
      }

      setAbonos(abonosData || []);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.message || 'Ocurrió un problema al cargar el detalle.'
      );
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, [id, router]);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await obtenerDetalle();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerDetalle]);

  const totalAbonado = abonos.reduce(
    (total, abono) => total + Number(abono.monto || 0),
    0
  );
  const totalDeuda = Number(deuda?.precio || 0);
  const saldo = Math.max(0, totalDeuda - totalAbonado);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <IosScreenHeader
        title="Detalle de deuda"
        subtitle="Información completa de la compra"
      />

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={styles.loadingText}>Cargando detalle...</Text>
        </View>
      ) : !deuda ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyTitle}>No se encontró esta deuda.</Text>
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
              refreshing={refrescando}
              onRefresh={() => {
                setRefrescando(true);
                void obtenerDetalle();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
        >
          <View style={styles.card}>
            <View style={styles.productTop}>
              <ProductImage
                productName={deuda.producto}
                size={72}
                borderRadius={16}
              />
              <View style={styles.flex}>
                <Text style={styles.kicker}>PRODUCTO</Text>
                <Text style={styles.productTitle}>{deuda.producto}</Text>
              </View>
            </View>

            <View style={styles.divider} />

            <Text style={styles.kicker}>CLIENTE</Text>
            <Text style={styles.clientName}>
              {cliente?.nombre || 'Cliente'}
            </Text>
            {cliente?.telefono ? (
              <Text style={styles.clientPhone}>{cliente.telefono}</Text>
            ) : null}

            <View style={styles.divider} />

            <Text style={styles.kicker}>REGISTRADO EL</Text>
            <Text style={styles.dateText}>
              {fechaCompleta(deuda.fecha_anotacion)}
            </Text>

            <View style={styles.divider} />

            <View style={styles.row}>
              <Text style={styles.rowLabel}>Cantidad</Text>
              <Text style={styles.rowValue}>
                {deuda.cantidad || 'No especificada'}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Precio total</Text>
              <Text style={styles.rowValue}>{dinero(totalDeuda)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Resumen de la deuda</Text>

          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Total de la deuda</Text>
              <Text style={styles.rowValue}>{dinero(totalDeuda)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.rowLabel}>Total abonado</Text>
              <Text style={styles.paidValue}>{dinero(totalAbonado)}</Text>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <Text style={styles.balanceLabel}>Saldo pendiente</Text>
              <Text style={styles.balanceValue}>{dinero(saldo)}</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>
            Historial de abonos ({abonos.length})
          </Text>

          {abonos.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.emptyDesc}>
                Todavía no hay abonos registrados para esta deuda.
              </Text>
            </View>
          ) : (
            abonos.map((abono) => (
              <View key={abono.id} style={styles.abonoCard}>
                <View style={styles.abonoTop}>
                  <Text style={styles.abonoAmount}>
                    + {dinero(Number(abono.monto))}
                  </Text>
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={IOS_COLORS.success}
                  />
                </View>
                <Text style={styles.abonoDate}>
                  {fechaCompleta(abono.fecha_abono)}
                </Text>
                {abono.observacion ? (
                  <Text style={styles.abonoObs}>{abono.observacion}</Text>
                ) : null}
              </View>
            ))
          )}

          <AnimatedPressable
            style={styles.refreshBtn}
            haptic="light"
            onPress={() => {
              setRefrescando(true);
              void obtenerDetalle();
            }}
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={IOS_COLORS.primaryDark}
            />
            <Text style={styles.refreshBtnText}>Actualizar información</Text>
          </AnimatedPressable>
        </ScrollView>
      )}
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
    padding: 24,
    gap: 14,
  },
  loadingText: { color: IOS_COLORS.textSecondary, fontSize: 16, fontWeight: '600' },
  emptyTitle: { color: IOS_COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  content: { paddingHorizontal: 18, paddingTop: 20 },
  card: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  productTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  kicker: {
    color: IOS_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  productTitle: { color: IOS_COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  clientName: { color: IOS_COLORS.textPrimary, fontSize: 18, fontWeight: '700' },
  clientPhone: { color: IOS_COLORS.textSecondary, fontSize: 16, marginTop: 2 },
  dateText: {
    color: IOS_COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
    textTransform: 'capitalize',
    lineHeight: 23,
  },
  divider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 5,
  },
  rowLabel: { color: IOS_COLORS.textSecondary, fontSize: 16 },
  rowValue: { color: IOS_COLORS.textPrimary, fontSize: 17, fontWeight: '700' },
  paidValue: { color: IOS_COLORS.success, fontSize: 17, fontWeight: '800' },
  balanceLabel: { color: IOS_COLORS.textPrimary, fontSize: 17, fontWeight: '800' },
  balanceValue: { color: IOS_COLORS.danger, fontSize: 22, fontWeight: '900' },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 21,
    fontWeight: '800',
    marginTop: 24,
    marginBottom: 12,
  },
  emptyDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    lineHeight: 22,
  },
  abonoCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.md,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  abonoTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  abonoAmount: { color: IOS_COLORS.success, fontSize: 19, fontWeight: '800' },
  abonoDate: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    marginTop: 4,
    textTransform: 'capitalize',
  },
  abonoObs: { color: IOS_COLORS.textPrimary, fontSize: 15, marginTop: 6 },
  refreshBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: IOS_COLORS.primarySoft,
    borderRadius: IOS_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 18,
  },
  refreshBtnText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
});
