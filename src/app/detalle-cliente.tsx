import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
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

type Cliente = {
  id: number;
  nombre: string;
  telefono: string | null;
};

type Deuda = {
  id: number;
  deudor_id: number;
  producto: string;
  cantidad: string | null;
  precio: number;
  fecha_anotacion: string | null;
};

type Articulo = {
  id: number;
  deuda_id: number;
  producto: string;
  cantidad: string | null;
  precio: number;
};

type Abono = {
  id: number;
  deuda_id: number;
  monto: number;
  fecha_abono: string | null;
  observacion: string | null;
};

const WHATSAPP_GREEN = '#25D366';

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const fechaCompleta = (fecha: string | null) => {
  if (!fecha) return 'Fecha no disponible';
  const date = new Date(fecha);
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible';

  return date.toLocaleString('es-PE', {
    timeZone: 'America/Lima',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const obtenerTelefono = (telefono: string | null) => {
  if (!telefono?.trim()) return null;
  let numero = telefono.replace(/\D/g, '');
  if (numero.length === 9) numero = `51${numero}`;
  if (numero.length !== 11 || !numero.startsWith('51')) return null;
  return numero;
};

export default function DetalleClienteScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { clienteId } = useLocalSearchParams<{ clienteId: string }>();

  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [abonos, setAbonos] = useState<Abono[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);

  const obtenerCuenta = useCallback(async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('Inicia sesión nuevamente.');

      const id = Number(clienteId);
      if (!Number.isFinite(id)) throw new Error('El cliente no es válido.');

      const { data: clienteData, error: clienteError } = await supabase
        .from('deudores')
        .select('id,nombre,telefono')
        .eq('id', id)
        .eq('owner_id', user.id)
        .single();

      if (clienteError) throw clienteError;

      const { data: deudasData, error: deudasError } = await supabase
        .from('deudas')
        .select('id,deudor_id,producto,cantidad,precio,fecha_anotacion')
        .eq('deudor_id', id)
        .eq('owner_id', user.id)
        .order('fecha_anotacion', { ascending: false });

      if (deudasError) throw deudasError;

      const listaDeudas = (deudasData || []) as Deuda[];
      const ids = listaDeudas.map((d) => d.id);

      let listaArticulos: Articulo[] = [];
      let listaAbonos: Abono[] = [];

      if (ids.length > 0) {
        const [rArticulos, rAbonos] = await Promise.all([
          supabase
            .from('detalle_deudas')
            .select('id,deuda_id,producto,cantidad,precio')
            .eq('owner_id', user.id)
            .in('deuda_id', ids),
          supabase
            .from('abonos')
            .select('id,deuda_id,monto,fecha_abono,observacion')
            .eq('owner_id', user.id)
            .in('deuda_id', ids)
            .order('fecha_abono', { ascending: false }),
        ]);

        if (rArticulos.error) throw rArticulos.error;
        if (rAbonos.error) throw rAbonos.error;

        listaArticulos = (rArticulos.data || []) as Articulo[];
        listaAbonos = (rAbonos.data || []) as Abono[];
      }

      setCliente(clienteData as Cliente);
      setDeudas(listaDeudas);
      setArticulos(listaArticulos);
      setAbonos(listaAbonos);
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.message || 'No se pudo cargar la cuenta del cliente.',
        [{ text: 'Volver', onPress: () => router.back() }]
      );
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, [clienteId, router]);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await obtenerCuenta();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [obtenerCuenta]);

  const totalComprado = deudas.reduce(
    (suma, deuda) => suma + Number(deuda.precio || 0),
    0
  );
  const totalAbonado = abonos.reduce(
    (suma, abono) => suma + Number(abono.monto || 0),
    0
  );
  const saldoPendiente = Math.max(0, totalComprado - totalAbonado);

  const abonosDeDeuda = (deudaId: number) =>
    abonos.filter((abono) => abono.deuda_id === deudaId);

  const articulosDeDeuda = (deudaId: number) =>
    articulos.filter((articulo) => articulo.deuda_id === deudaId);

  const totalAbonadoDeDeuda = (deudaId: number) =>
    abonosDeDeuda(deudaId).reduce(
      (suma, abono) => suma + Number(abono.monto || 0),
      0
    );

  const formatearCantidad = (cantidad: string | null) =>
    cantidad?.trim() ? cantidad.trim() : '';

  const enviarCompraWhatsApp = async (deuda: Deuda) => {
    if (!cliente?.telefono?.trim()) {
      Alert.alert('Sin teléfono', 'Este cliente no tiene un número registrado.');
      return;
    }

    const telefono = obtenerTelefono(cliente.telefono);
    if (!telefono) {
      Alert.alert(
        'Número no válido',
        'Revisa que el teléfono tenga un número válido de Perú (9 dígitos).'
      );
      return;
    }

    const productosCompra = articulosDeDeuda(deuda.id);
    const lineasProductos =
      productosCompra.length > 0
        ? productosCompra.map((articulo) => {
            const cant = formatearCantidad(articulo.cantidad);
            return `• ${articulo.producto}${cant ? ` — ${cant}` : ''} — ${dinero(
              Number(articulo.precio)
            )}`;
          })
        : [
            `• ${deuda.producto}${
              formatearCantidad(deuda.cantidad)
                ? ` — ${formatearCantidad(deuda.cantidad)}`
                : ''
            } — ${dinero(Number(deuda.precio))}`,
          ];

    const mensaje = `mas ${lineasProductos
      .map((linea) => linea.replace(/^• /, '').replace(/ — /g, ' '))
      .join(', ')}`;

    const url = `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'No se pudo abrir WhatsApp',
        'Comprueba que WhatsApp esté instalado en tu iPhone.'
      );
    }
  };

  const enviarWhatsApp = async () => {
    if (!cliente?.telefono?.trim()) {
      Alert.alert('Sin teléfono', 'Este cliente no tiene un número registrado.');
      return;
    }

    const telefono = obtenerTelefono(cliente.telefono);
    if (!telefono) {
      Alert.alert(
        'Número no válido',
        'Revisa que el teléfono tenga un número válido de Perú (9 dígitos).'
      );
      return;
    }

    const comprasTexto = deudas
      .filter((deuda) => Number(deuda.precio) - totalAbonadoDeDeuda(deuda.id) > 0.009)
      .map((deuda, index) => {
        const saldo = Math.max(
          0,
          Number(deuda.precio) - totalAbonadoDeDeuda(deuda.id)
        );
        return `${index + 1}. ${fechaCompleta(deuda.fecha_anotacion)}\n   ${dinero(
          saldo
        )} pendiente`;
      });

    const mensaje = [
      `Hola, ${cliente.nombre}.`,
      '',
      'Te comparto el resumen de tu cuenta:',
      `Total de compras: ${dinero(totalComprado)}`,
      `Total abonado: ${dinero(totalAbonado)}`,
      `Saldo pendiente: ${dinero(saldoPendiente)}`,
      '',
      comprasTexto.length
        ? `Compras con saldo pendiente:\n${comprasTexto.join('\n')}`
        : 'Actualmente no tienes compras pendientes.',
      '',
      'Gracias.',
    ].join('\n');

    const url = `https://wa.me/${telefono}?text=${encodeURIComponent(mensaje)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'No se pudo abrir WhatsApp',
        'Comprueba que WhatsApp esté instalado en tu iPhone.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <IosScreenHeader
        title="Estado de cuenta"
        subtitle={cliente ? cliente.nombre : 'Historial completo'}
      />

      {cargando ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={styles.loadingText}>Cargando cuenta del cliente...</Text>
        </View>
      ) : !cliente ? (
        <View style={styles.centerBox}>
          <Text style={styles.emptyTitle}>No se encontró este cliente.</Text>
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
                void obtenerCuenta();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
        >
          {/* Tarjeta principal del cliente */}
          <View style={styles.clientCard}>
            <View style={styles.clientTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {cliente.nombre.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={styles.flex}>
                <Text style={styles.clientName}>{cliente.nombre}</Text>
                <Text style={styles.clientPhone}>
                  {cliente.telefono || 'Sin teléfono registrado'}
                </Text>
              </View>
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.summaryLabel}>DEBE ACTUALMENTE</Text>
              <Text style={styles.summaryBalance}>
                {dinero(saldoPendiente)}
              </Text>

              <View style={styles.summaryDivider} />

              <View style={styles.summaryRow}>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>Total comprado</Text>
                  <Text style={styles.summaryValue}>
                    {dinero(totalComprado)}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <Text style={styles.smallLabel}>Total abonado</Text>
                  <Text style={styles.summaryPaid}>
                    {dinero(totalAbonado)}
                  </Text>
                </View>
              </View>
            </View>

            {cliente.telefono?.trim() ? (
              <AnimatedPressable
                style={styles.whatsappBtn}
                haptic="medium"
                onPress={enviarWhatsApp}
              >
                <Ionicons
                  name="logo-whatsapp"
                  size={22}
                  color={IOS_COLORS.textOnPrimary}
                />
                <Text style={styles.whatsappBtnText}>
                  Enviar estado de cuenta por WhatsApp
                </Text>
              </AnimatedPressable>
            ) : (
              <View style={styles.noPhoneBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={22}
                  color={IOS_COLORS.textSecondary}
                />
                <Text style={styles.noPhoneText}>
                  Agrega un teléfono en Clientes para enviar el estado de cuenta
                  por WhatsApp.
                </Text>
              </View>
            )}
          </View>

          <Text style={styles.sectionTitle}>Todas las compras</Text>
          <Text style={styles.sectionSubtitle}>
            {deudas.length}{' '}
            {deudas.length === 1 ? 'compra registrada' : 'compras registradas'}
          </Text>

          {deudas.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Todavía no hay compras</Text>
              <Text style={styles.emptyDesc}>
                Cuando registres una compra para este cliente, aparecerá aquí.
              </Text>
            </View>
          ) : (
            deudas.map((deuda, index) => {
              const productosCompra = articulosDeDeuda(deuda.id);
              const abonado = totalAbonadoDeDeuda(deuda.id);
              const total = Number(deuda.precio || 0);
              const saldo = Math.max(0, total - abonado);
              const porcentaje =
                total > 0 ? Math.min(100, (abonado / total) * 100) : 0;
              const pagado = saldo <= 0.009;

              return (
                <View key={deuda.id} style={styles.purchaseCard}>
                  <View style={styles.purchaseHeader}>
                    <View style={styles.purchaseNum}>
                      <Text style={styles.purchaseNumText}>
                        #{deudas.length - index}
                      </Text>
                    </View>
                    <View style={styles.flex}>
                      <Text style={styles.purchaseTitle}>Compra</Text>
                      <Text style={styles.purchaseDate}>
                        {fechaCompleta(deuda.fecha_anotacion)}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.statusBadge,
                        pagado ? styles.statusPaid : styles.statusPending,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          pagado
                            ? styles.statusTextPaid
                            : styles.statusTextPending,
                        ]}
                      >
                        {pagado ? 'Pagado' : 'Pendiente'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.divider} />

                  <Text style={styles.productsHeading}>
                    Productos de esta compra
                  </Text>

                  {productosCompra.length > 0 ? (
                    productosCompra.map((articulo) => (
                      <View key={articulo.id} style={styles.productRow}>
                        <ProductImage
                          productName={articulo.producto}
                          size={44}
                          borderRadius={10}
                        />
                        <View style={[styles.flex, { marginLeft: 12 }]}>
                          <Text style={styles.productName}>
                            {articulo.producto}
                          </Text>
                          <Text style={styles.productQty}>
                            {articulo.cantidad || 'Cantidad no especificada'}
                          </Text>
                        </View>
                        <Text style={styles.productPrice}>
                          {dinero(Number(articulo.precio))}
                        </Text>
                      </View>
                    ))
                  ) : (
                    <View style={styles.productRow}>
                      <ProductImage
                        productName={deuda.producto}
                        size={44}
                        borderRadius={10}
                      />
                      <View style={[styles.flex, { marginLeft: 12 }]}>
                        <Text style={styles.productName}>{deuda.producto}</Text>
                        <Text style={styles.productQty}>
                          {deuda.cantidad || 'Sin detalle de productos'}
                        </Text>
                      </View>
                      <Text style={styles.productPrice}>{dinero(total)}</Text>
                    </View>
                  )}

                  <View style={styles.divider} />

                  <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Total de compra</Text>
                    <Text style={styles.amountValue}>{dinero(total)}</Text>
                  </View>
                  <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Abonado</Text>
                    <Text style={styles.amountPaid}>{dinero(abonado)}</Text>
                  </View>
                  <View style={styles.amountRow}>
                    <Text style={styles.amountLabel}>Saldo pendiente</Text>
                    <Text style={styles.amountBalance}>{dinero(saldo)}</Text>
                  </View>

                  <View style={styles.progressBg}>
                    <View
                      style={[styles.progressFill, { width: `${porcentaje}%` }]}
                    />
                  </View>

                  <AnimatedPressable
                    style={styles.purchaseWhatsappBtn}
                    haptic="light"
                    onPress={() => enviarCompraWhatsApp(deuda)}
                  >
                    <Ionicons
                      name="logo-whatsapp"
                      size={20}
                      color={IOS_COLORS.textOnPrimary}
                    />
                    <Text style={styles.purchaseWhatsappText}>
                      Enviar esta compra por WhatsApp
                    </Text>
                  </AnimatedPressable>

                  <AnimatedPressable
                    style={styles.detailsBtn}
                    haptic="light"
                    onPress={() =>
                      router.push({
                        pathname: '/detalle-deuda',
                        params: { id: String(deuda.id) },
                      })
                    }
                  >
                    <Ionicons
                      name="document-text-outline"
                      size={20}
                      color={IOS_COLORS.primaryDark}
                    />
                    <Text style={styles.detailsBtnText}>
                      Ver historial de pagos y detalle
                    </Text>
                  </AnimatedPressable>
                </View>
              );
            })
          )}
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
  content: { paddingHorizontal: 18, paddingTop: 20 },
  clientCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  clientTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: IOS_COLORS.primary, fontSize: 24, fontWeight: '800' },
  clientName: { color: IOS_COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  clientPhone: { color: IOS_COLORS.textSecondary, fontSize: 16, marginTop: 2 },
  summaryBox: {
    backgroundColor: IOS_COLORS.primaryTint,
    borderRadius: IOS_RADIUS.md,
    padding: 16,
    marginTop: 16,
  },
  summaryLabel: {
    color: IOS_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  summaryBalance: {
    color: IOS_COLORS.danger,
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: IOS_COLORS.border,
    marginVertical: 12,
  },
  summaryRow: { flexDirection: 'row', gap: 12 },
  smallLabel: { color: IOS_COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  summaryValue: {
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
  },
  summaryPaid: {
    color: IOS_COLORS.success,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 3,
  },
  whatsappBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: WHATSAPP_GREEN,
    borderRadius: IOS_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  whatsappBtnText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  noPhoneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: IOS_COLORS.background,
    padding: 14,
    borderRadius: IOS_RADIUS.sm,
    marginTop: 16,
  },
  noPhoneText: {
    flex: 1,
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 21,
  },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginTop: 24,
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
  emptyTitle: { color: IOS_COLORS.textPrimary, fontSize: 19, fontWeight: '800' },
  emptyDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
  purchaseCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  purchaseHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  purchaseNum: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  purchaseNumText: { color: IOS_COLORS.primary, fontSize: 16, fontWeight: '800' },
  purchaseTitle: { color: IOS_COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  purchaseDate: { color: IOS_COLORS.textSecondary, fontSize: 14, marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: IOS_RADIUS.full,
  },
  statusPaid: { backgroundColor: IOS_COLORS.successSoft },
  statusPending: { backgroundColor: IOS_COLORS.dangerSoft },
  statusText: { fontSize: 14, fontWeight: '800' },
  statusTextPaid: { color: IOS_COLORS.success },
  statusTextPending: { color: IOS_COLORS.danger },
  divider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  productsHeading: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
  productName: { color: IOS_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  productQty: { color: IOS_COLORS.textSecondary, fontSize: 14, marginTop: 2 },
  productPrice: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
    marginLeft: 8,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  amountLabel: { color: IOS_COLORS.textSecondary, fontSize: 16 },
  amountValue: { color: IOS_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  amountPaid: { color: IOS_COLORS.success, fontSize: 16, fontWeight: '800' },
  amountBalance: { color: IOS_COLORS.danger, fontSize: 18, fontWeight: '900' },
  progressBg: {
    height: 8,
    backgroundColor: IOS_COLORS.surfaceMuted,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 12,
  },
  progressFill: { height: 8, backgroundColor: IOS_COLORS.accent, borderRadius: 6 },
  purchaseWhatsappBtn: {
    minHeight: IOS_TOUCH.minHeight,
    backgroundColor: WHATSAPP_GREEN,
    borderRadius: IOS_RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 14,
  },
  purchaseWhatsappText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  detailsBtn: {
    minHeight: IOS_TOUCH.minHeight,
    backgroundColor: IOS_COLORS.primarySoft,
    borderRadius: IOS_RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 10,
    paddingHorizontal: 14,
  },
  detailsBtnText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '700',
  },
});
