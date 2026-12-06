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
import Animated, { FadeInDown } from 'react-native-reanimated';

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

type Producto = {
  id: number;
  nombre: string;
  tipo: 'unidad' | 'kilo';
  precio: number;
  imagen_url?: string | null;
};

type Deuda = {
  id: number;
  deudor_id: number;
  producto: string;
  cantidad: string | null;
  precio: number;
  fecha_anotacion: string | null;
  owner_id: string;
  clienteNombre: string;
  clienteTelefono: string | null;
  abonado: number;
  saldo: number;
};

type CuentaCliente = {
  cliente: Cliente;
  deudas: Deuda[];
  total: number;
  abonado: number;
  saldo: number;
};

type Articulo = {
  id: string;
  producto: string;
  cantidad: string;
  precio: number;
  imagen_url?: string | null;
};

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

export default function DeudasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [deudas, setDeudas] = useState<Deuda[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [clienteSeleccionado, setClienteSeleccionado] = useState<Cliente | null>(null);
  const [buscarCliente, setBuscarCliente] = useState('');
  const [buscarProducto, setBuscarProducto] = useState('');
  const [productoSeleccionado, setProductoSeleccionado] = useState<Producto | null>(null);
  const [mostrarClientes, setMostrarClientes] = useState(false);
  const [mostrarProductos, setMostrarProductos] = useState(false);

  const [cantidad, setCantidad] = useState('');
  const [modoKilo, setModoKilo] = useState<'precio' | 'peso'>('precio');
  const [unidadPeso, setUnidadPeso] = useState<'g' | 'kg'>('g');
  const [articulos, setArticulos] = useState<Articulo[]>([]);
  const [conceptoDirecto, setConceptoDirecto] = useState('');
  const [montoDirecto, setMontoDirecto] = useState('');
  const [mostrarMontoDirecto, setMostrarMontoDirecto] = useState(false);

  const numero = (valor: string) => Number(valor.trim().replace(',', '.'));

  const obtenerDatos = useCallback(async () => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) {
        Alert.alert('Sesión', 'Inicia sesión para consultar las deudas.');
        return;
      }

      const [rClientes, rProductosInicial, rDeudas] = await Promise.all([
        supabase
          .from('deudores')
          .select('id,nombre,telefono')
          .eq('owner_id', user.id)
          .order('nombre', { ascending: true }),
        supabase
          .from('productos')
          .select('id,nombre,tipo,precio,imagen_url')
          .eq('owner_id', user.id)
          .order('nombre', { ascending: true }),
        supabase
          .from('deudas')
          .select('id,deudor_id,producto,cantidad,precio,fecha_anotacion,owner_id')
          .eq('owner_id', user.id)
          .order('fecha_anotacion', { ascending: false }),
      ]);

      if (rClientes.error) throw rClientes.error;
      if (rDeudas.error) throw rDeudas.error;

      let listaProductos: Producto[] = [];
      if (rProductosInicial.error) {
        const msg = String(rProductosInicial.error.message || '').toLowerCase();
        if (rProductosInicial.error.code === '42703' || msg.includes('imagen_url')) {
          const rProductosFallback = await supabase
            .from('productos')
            .select('id,nombre,tipo,precio')
            .eq('owner_id', user.id)
            .order('nombre', { ascending: true });
          if (rProductosFallback.error) throw rProductosFallback.error;
          listaProductos = (rProductosFallback.data || []) as Producto[];
        } else {
          throw rProductosInicial.error;
        }
      } else {
        listaProductos = (rProductosInicial.data || []) as Producto[];
      }

      const listaClientes = (rClientes.data || []) as Cliente[];
      const datosDeudas = rDeudas.data || [];

      let abonos: { deuda_id: number | null; monto: number }[] = [];
      if (datosDeudas.length) {
        const ids = datosDeudas.map((d: any) => d.id);
        const { data, error } = await supabase
          .from('abonos')
          .select('deuda_id,monto')
          .eq('owner_id', user.id)
          .in('deuda_id', ids);
        if (error) throw error;
        abonos = (data || []) as typeof abonos;
      }

      const preparadas: Deuda[] = datosDeudas.map((d: any) => {
        const cliente = listaClientes.find((c) => c.id === d.deudor_id);
        const abonado = abonos
          .filter((a) => a.deuda_id === d.id)
          .reduce((s, a) => s + Number(a.monto || 0), 0);
        const precio = Number(d.precio || 0);

        return {
          ...d,
          clienteNombre: cliente?.nombre || 'Cliente no encontrado',
          clienteTelefono: cliente?.telefono || null,
          abonado,
          saldo: Math.max(0, precio - abonado),
        };
      });

      setClientes(listaClientes);
      setProductos(listaProductos);
      setDeudas(preparadas);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'No se pudieron cargar los datos.');
    } finally {
      setCargando(false);
      setRefrescando(false);
    }
  }, []);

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

  const cuentas = useMemo<CuentaCliente[]>(() => {
    const agrupadas = new Map<number, Deuda[]>();
    deudas.forEach((deuda) => {
      const lista = agrupadas.get(deuda.deudor_id) || [];
      lista.push(deuda);
      agrupadas.set(deuda.deudor_id, lista);
    });

    return clientes
      .filter((cliente) => agrupadas.has(cliente.id))
      .map((cliente) => {
        const compras = agrupadas.get(cliente.id) || [];
        return {
          cliente,
          deudas: compras,
          total: compras.reduce((s, d) => s + Number(d.precio || 0), 0),
          abonado: compras.reduce((s, d) => s + d.abonado, 0),
          saldo: compras.reduce((s, d) => s + d.saldo, 0),
        };
      })
      .sort((a, b) => a.cliente.nombre.localeCompare(b.cliente.nombre));
  }, [clientes, deudas]);

  const cuentasFiltradas = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    if (!texto) return cuentas;
    return cuentas.filter(
      (cuenta) =>
        cuenta.cliente.nombre.toLowerCase().includes(texto) ||
        (cuenta.cliente.telefono || '').includes(texto) ||
        cuenta.deudas.some((d) => d.producto.toLowerCase().includes(texto))
    );
  }, [cuentas, busqueda]);

  const totalDeudas = deudas.reduce((s, d) => s + Number(d.precio || 0), 0);
  const totalAbonado = deudas.reduce((s, d) => s + d.abonado, 0);
  const totalPendiente = deudas.reduce((s, d) => s + d.saldo, 0);

  const limpiarFormulario = () => {
    setClienteSeleccionado(null);
    setBuscarCliente('');
    setBuscarProducto('');
    setProductoSeleccionado(null);
    setCantidad('');
    setModoKilo('precio');
    setUnidadPeso('g');
    setArticulos([]);
    setConceptoDirecto('');
    setMontoDirecto('');
    setMostrarClientes(false);
    setMostrarProductos(false);
    setMostrarMontoDirecto(false);
  };

  const abrirNuevaDeuda = () => {
    limpiarFormulario();
    setModalVisible(true);
  };

  const clientesFiltrados = clientes.filter((c) =>
    c.nombre.toLowerCase().includes(buscarCliente.trim().toLowerCase())
  );

  const productosFiltrados = productos.filter((p) =>
    p.nombre.toLowerCase().includes(buscarProducto.trim().toLowerCase())
  );

  const calcularArticulo = () => {
    if (!productoSeleccionado || !cantidad.trim()) return null;
    const valor = numero(cantidad);
    const precio = Number(productoSeleccionado.precio);
    if (!Number.isFinite(valor) || valor <= 0 || !Number.isFinite(precio) || precio <= 0)
      return null;

    if (productoSeleccionado.tipo === 'unidad') {
      return {
        total: valor * precio,
        detalle: `${valor} unidades`,
        cantidad: `${valor} unidades`,
      };
    }

    if (modoKilo === 'precio') {
      const kg = valor / precio;
      const gramos = kg * 1000;
      const texto = gramos >= 1000 ? `${kg.toFixed(3)} kg` : `${gramos.toFixed(0)} g`;
      return { total: valor, detalle: texto, cantidad: texto };
    }

    const kg = unidadPeso === 'g' ? valor / 1000 : valor;
    const gramos = kg * 1000;
    const texto = gramos >= 1000 ? `${kg.toFixed(3)} kg` : `${gramos.toFixed(0)} g`;
    return { total: kg * precio, detalle: texto, cantidad: texto };
  };

  const agregarProducto = () => {
    if (!productoSeleccionado) {
      Alert.alert('Selecciona un producto', 'Elige un producto primero.');
      return;
    }
    const calculo = calcularArticulo();
    if (!calculo || calculo.total <= 0) {
      Alert.alert('Dato inválido', 'Ingresa una cantidad, peso o precio válido.');
      return;
    }

    setArticulos((actuales) => [
      ...actuales,
      {
        id: `${Date.now()}-${Math.random()}`,
        producto: productoSeleccionado.nombre,
        cantidad: calculo.cantidad,
        precio: Number(calculo.total.toFixed(2)),
        imagen_url: productoSeleccionado.imagen_url,
      },
    ]);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setProductoSeleccionado(null);
    setBuscarProducto('');
    setCantidad('');
    setModoKilo('precio');
    setUnidadPeso('g');
    setMostrarProductos(false);
  };

  const agregarMontoDirecto = () => {
    const concepto = conceptoDirecto.trim();
    const monto = numero(montoDirecto);
    if (!concepto) {
      Alert.alert('Falta el concepto', 'Escribe una descripción.');
      return;
    }
    if (!Number.isFinite(monto) || monto <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un monto mayor que cero.');
      return;
    }

    setArticulos((actuales) => [
      ...actuales,
      {
        id: `${Date.now()}-${Math.random()}`,
        producto: concepto,
        cantidad: 'Monto directo',
        precio: Number(monto.toFixed(2)),
      },
    ]);
    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    setConceptoDirecto('');
    setMontoDirecto('');
    setMostrarMontoDirecto(false);
  };

  const totalFormulario = articulos.reduce((s, a) => s + a.precio, 0);

  const guardarDeuda = async () => {
    if (!clienteSeleccionado) {
      Alert.alert('Selecciona un cliente', 'Debes elegir un cliente.');
      return;
    }
    if (!articulos.length) {
      Alert.alert('No hay artículos', 'Agrega al menos un producto o monto.');
      return;
    }

    try {
      setGuardando(true);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) throw new Error('Inicia sesión nuevamente.');

      const total = Number(totalFormulario.toFixed(2));
      const { data: nueva, error: errorDeuda } = await supabase
        .from('deudas')
        .insert({
          deudor_id: clienteSeleccionado.id,
          producto: `Compra (${articulos.length} productos)`,
          cantidad: `${articulos.length} productos`,
          precio: total,
          owner_id: user.id,
        })
        .select('id')
        .single();

      if (errorDeuda) throw errorDeuda;
      if (!nueva) throw new Error('No se pudo obtener la compra creada.');

      const detalles = articulos.map((a) => ({
        deuda_id: nueva.id,
        producto: a.producto,
        cantidad: a.cantidad,
        precio: Number(a.precio.toFixed(2)),
        owner_id: user.id,
      }));

      const { error: errorDetalles } = await supabase
        .from('detalle_deudas')
        .insert(detalles);
      if (errorDetalles) {
        await supabase
          .from('deudas')
          .delete()
          .eq('id', nueva.id)
          .eq('owner_id', user.id);
        throw errorDetalles;
      }

      setModalVisible(false);
      limpiarFormulario();
      setRefrescando(true);
      await obtenerDatos();
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      Alert.alert('¡Compra registrada!', `Se guardó una compra de ${dinero(total)}.`);
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert('No se pudo guardar', error?.message || 'Inténtalo nuevamente.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <IosScreenHeader
          title="Deudas"
          subtitle="Cuentas por cliente"
          badgeNumber={cuentas.length}
          badgeLabel="Clientes"
        />

        <ScrollView
          style={styles.body}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refrescando}
              onRefresh={() => {
                setRefrescando(true);
                void obtenerDatos();
              }}
              tintColor={IOS_COLORS.primary}
              colors={[IOS_COLORS.primary]}
            />
          }
        >
          {/* Resumen principal claro y grande */}
          <View style={styles.summaryCard}>
            <Text style={styles.summaryKicker}>SALDO PENDIENTE TOTAL</Text>
            <Text style={styles.pendingHero}>{dinero(totalPendiente)}</Text>

            <View style={styles.summaryDivider} />

            <View style={styles.summaryRow}>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>Total registrado</Text>
                <Text style={styles.summaryValue}>{dinero(totalDeudas)}</Text>
              </View>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryLabel}>Total abonado</Text>
                <Text style={styles.summaryPaid}>{dinero(totalAbonado)}</Text>
              </View>
            </View>
          </View>

          {/* Botón grande Agregar compra */}
          <AnimatedPressable
            style={styles.addMainButton}
            haptic="medium"
            onPress={abrirNuevaDeuda}
          >
            <Ionicons
              name="add-circle-outline"
              size={24}
              color={IOS_COLORS.textOnPrimary}
            />
            <Text style={styles.addMainButtonText}>Registrar nueva compra</Text>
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
            {!!busqueda && (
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

          <Text style={styles.sectionTitle}>Cuentas de clientes</Text>
          <Text style={styles.sectionSubtitle}>
            Toca un cliente para ver todas sus compras
          </Text>

          {cargando ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={IOS_COLORS.primary} />
              <Text style={styles.loadingText}>Cargando cuentas...</Text>
            </View>
          ) : cuentasFiltradas.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconBox}>
                <Ionicons
                  name="receipt-outline"
                  size={36}
                  color={IOS_COLORS.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {busqueda ? 'No encontramos resultados' : 'Aún no tienes cuentas'}
              </Text>
              <Text style={styles.emptyText}>
                {busqueda
                  ? 'Prueba con otro nombre o producto.'
                  : 'Registra una compra para llevar el control de cada cliente.'}
              </Text>
              {!busqueda && (
                <AnimatedPressable
                  style={styles.emptyButton}
                  haptic="medium"
                  onPress={abrirNuevaDeuda}
                >
                  <Ionicons
                    name="add-circle-outline"
                    size={22}
                    color={IOS_COLORS.textOnPrimary}
                  />
                  <Text style={styles.emptyButtonText}>
                    Registrar primera compra
                  </Text>
                </AnimatedPressable>
              )}
            </View>
          ) : (
            cuentasFiltradas.map((cuenta, index) => {
              const porcentaje =
                cuenta.total > 0
                  ? Math.min(100, (cuenta.abonado / cuenta.total) * 100)
                  : 0;
              return (
                <Animated.View
                  key={cuenta.cliente.id}
                  entering={FadeInDown.delay(Math.min(index, 8) * 40)
                    .duration(300)
                    .springify()
                    .damping(20)}
                >
                  <AnimatedPressable
                    style={styles.clientCard}
                    haptic="light"
                    onPress={() =>
                      router.push({
                        pathname: '/detalle-cliente',
                        params: { clienteId: String(cuenta.cliente.id) },
                      })
                    }
                  >
                    <View style={styles.clientTop}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>
                          {cuenta.cliente.nombre.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.clientInfo}>
                        <Text style={styles.clientName}>
                          {cuenta.cliente.nombre}
                        </Text>
                        <Text style={styles.clientPhone}>
                          {cuenta.cliente.telefono || 'Sin teléfono'}
                        </Text>
                        <Text style={styles.purchaseCount}>
                          {cuenta.deudas.length}{' '}
                          {cuenta.deudas.length === 1
                            ? 'compra registrada'
                            : 'compras registradas'}
                        </Text>
                      </View>
                      <View style={styles.chevronCircle}>
                        <Ionicons
                          name="chevron-forward"
                          size={22}
                          color={IOS_COLORS.primary}
                        />
                      </View>
                    </View>

                    <View style={styles.divider} />

                    <View style={styles.amountsRow}>
                      <View style={styles.amountCol}>
                        <Text style={styles.amountLabel}>Total</Text>
                        <Text style={styles.amountValue}>
                          {dinero(cuenta.total)}
                        </Text>
                      </View>
                      <View style={styles.amountCol}>
                        <Text style={styles.amountLabel}>Abonado</Text>
                        <Text style={styles.paidValue}>
                          {dinero(cuenta.abonado)}
                        </Text>
                      </View>
                      <View style={styles.amountCol}>
                        <Text style={styles.amountLabel}>Debe</Text>
                        <Text style={styles.balanceValue}>
                          {dinero(cuenta.saldo)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.progressBg}>
                      <View
                        style={[styles.progressFill, { width: `${porcentaje}%` }]}
                      />
                    </View>

                    <View style={styles.openHintRow}>
                      <Text style={styles.openHint}>Ver cuenta completa</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={16}
                        color={IOS_COLORS.primary}
                      />
                    </View>
                  </AnimatedPressable>
                </Animated.View>
              );
            })
          )}
        </ScrollView>

        {/* Modal Nueva Compra */}
        <Modal
          visible={modalVisible}
          transparent
          animationType="slide"
          statusBarTranslucent
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <KeyboardAvoidingView
              style={styles.modalKeyboard}
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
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
                    <Text style={styles.modalTitle}>Nueva compra</Text>
                    <Text style={styles.modalSubtitle}>
                      Elige el cliente y agrega los productos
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
                  <Text style={styles.label}>1. Cliente</Text>
                  <AnimatedPressable
                    style={styles.select}
                    haptic="selection"
                    onPress={() => {
                      setMostrarClientes(!mostrarClientes);
                      setMostrarProductos(false);
                    }}
                  >
                    <Text
                      style={
                        !clienteSeleccionado
                          ? styles.placeholder
                          : styles.selectText
                      }
                    >
                      {clienteSeleccionado?.nombre || 'Toca para elegir cliente'}
                    </Text>
                    <Ionicons
                      name={mostrarClientes ? 'chevron-up' : 'chevron-down'}
                      size={22}
                      color={IOS_COLORS.primary}
                    />
                  </AnimatedPressable>

                  {mostrarClientes && (
                    <View style={styles.optionsBox}>
                      <TextInput
                        style={styles.optionSearch}
                        placeholder="Buscar cliente..."
                        placeholderTextColor={IOS_COLORS.textTertiary}
                        value={buscarCliente}
                        onChangeText={setBuscarCliente}
                      />
                      <ScrollView nestedScrollEnabled style={{ maxHeight: 170 }}>
                        {clientesFiltrados.map((c) => (
                          <AnimatedPressable
                            key={c.id}
                            style={styles.optionItem}
                            haptic="selection"
                            onPress={() => {
                              setClienteSeleccionado(c);
                              setBuscarCliente('');
                              setMostrarClientes(false);
                            }}
                          >
                            <Text style={styles.optionText}>{c.nombre}</Text>
                          </AnimatedPressable>
                        ))}
                        {!clientesFiltrados.length && (
                          <Text style={styles.noOptions}>No hay clientes.</Text>
                        )}
                      </ScrollView>
                    </View>
                  )}

                  <Text style={styles.label}>2. Producto</Text>
                  <AnimatedPressable
                    style={styles.select}
                    haptic="selection"
                    onPress={() => {
                      setMostrarProductos(!mostrarProductos);
                      setMostrarClientes(false);
                    }}
                  >
                    <Text
                      style={
                        !productoSeleccionado
                          ? styles.placeholder
                          : styles.selectText
                      }
                    >
                      {productoSeleccionado?.nombre || 'Toca para elegir producto'}
                    </Text>
                    <Ionicons
                      name={mostrarProductos ? 'chevron-up' : 'chevron-down'}
                      size={22}
                      color={IOS_COLORS.primary}
                    />
                  </AnimatedPressable>

                  {mostrarProductos && (
                    <View style={styles.optionsBox}>
                      <TextInput
                        style={styles.optionSearch}
                        placeholder="Buscar producto..."
                        placeholderTextColor={IOS_COLORS.textTertiary}
                        value={buscarProducto}
                        onChangeText={setBuscarProducto}
                      />
                      <ScrollView nestedScrollEnabled style={{ maxHeight: 220 }}>
                        {productosFiltrados.map((p) => (
                          <AnimatedPressable
                            key={p.id}
                            style={[styles.optionItem, styles.productOptionRow]}
                            haptic="selection"
                            onPress={() => {
                              setProductoSeleccionado(p);
                              setCantidad('');
                              setBuscarProducto('');
                              setMostrarProductos(false);
                            }}
                          >
                            <ProductImage
                              uri={p.imagen_url}
                              productName={p.nombre}
                              size={48}
                              borderRadius={12}
                            />
                            <View style={styles.flex}>
                              <Text style={styles.optionText}>{p.nombre}</Text>
                              <Text style={styles.optionDesc}>
                                {dinero(Number(p.precio))}
                                {p.tipo === 'kilo' ? ' por kg' : ' por unidad'}
                              </Text>
                            </View>
                          </AnimatedPressable>
                        ))}
                        {!productosFiltrados.length && (
                          <Text style={styles.noOptions}>No hay productos.</Text>
                        )}
                      </ScrollView>
                    </View>
                  )}

                  {productoSeleccionado && (
                    <View style={styles.productForm}>
                      <View style={styles.selectedProductHeader}>
                        <ProductImage
                          uri={productoSeleccionado.imagen_url}
                          productName={productoSeleccionado.nombre}
                          size={54}
                          borderRadius={12}
                        />
                        <View style={styles.flex}>
                          <Text style={styles.selectedName}>
                            {productoSeleccionado.nombre}
                          </Text>
                          <Text style={styles.selectedPrice}>
                            {dinero(Number(productoSeleccionado.precio))}
                            {productoSeleccionado.tipo === 'kilo'
                              ? ' / kg'
                              : ' / unidad'}
                          </Text>
                        </View>
                      </View>

                      {productoSeleccionado.tipo === 'kilo' && (
                        <>
                          <Text style={styles.label}>Calcular por</Text>
                          <View style={styles.row}>
                            <AnimatedPressable
                              style={[
                                styles.modeBtn,
                                modoKilo === 'precio' && styles.modeBtnActive,
                              ]}
                              haptic="selection"
                              onPress={() => {
                                setModoKilo('precio');
                                setCantidad('');
                              }}
                            >
                              <Text
                                style={[
                                  styles.modeText,
                                  modoKilo === 'precio' && styles.modeTextActive,
                                ]}
                              >
                                Precio (S/)
                              </Text>
                            </AnimatedPressable>
                            <AnimatedPressable
                              style={[
                                styles.modeBtn,
                                modoKilo === 'peso' && styles.modeBtnActive,
                              ]}
                              haptic="selection"
                              onPress={() => {
                                setModoKilo('peso');
                                setCantidad('');
                              }}
                            >
                              <Text
                                style={[
                                  styles.modeText,
                                  modoKilo === 'peso' && styles.modeTextActive,
                                ]}
                              >
                                Peso
                              </Text>
                            </AnimatedPressable>
                          </View>
                        </>
                      )}

                      <Text style={styles.label}>
                        {productoSeleccionado.tipo === 'unidad'
                          ? 'Cantidad de unidades'
                          : modoKilo === 'precio'
                            ? 'Monto en soles (S/)'
                            : 'Peso'}
                      </Text>

                      {productoSeleccionado.tipo === 'kilo' &&
                        modoKilo === 'peso' && (
                          <View style={styles.row}>
                            <AnimatedPressable
                              style={[
                                styles.modeBtn,
                                unidadPeso === 'g' && styles.modeBtnActive,
                              ]}
                              haptic="selection"
                              onPress={() => setUnidadPeso('g')}
                            >
                              <Text
                                style={[
                                  styles.modeText,
                                  unidadPeso === 'g' && styles.modeTextActive,
                                ]}
                              >
                                Gramos
                              </Text>
                            </AnimatedPressable>
                            <AnimatedPressable
                              style={[
                                styles.modeBtn,
                                unidadPeso === 'kg' && styles.modeBtnActive,
                              ]}
                              haptic="selection"
                              onPress={() => setUnidadPeso('kg')}
                            >
                              <Text
                                style={[
                                  styles.modeText,
                                  unidadPeso === 'kg' && styles.modeTextActive,
                                ]}
                              >
                                Kilos
                              </Text>
                            </AnimatedPressable>
                          </View>
                        )}

                      <TextInput
                        style={styles.input}
                        placeholder={
                          productoSeleccionado.tipo === 'unidad'
                            ? 'Ej. 3'
                            : modoKilo === 'precio'
                              ? 'Ej. 5.00'
                              : unidadPeso === 'g'
                                ? 'Ej. 500'
                                : 'Ej. 0.5'
                        }
                        placeholderTextColor={IOS_COLORS.textTertiary}
                        value={cantidad}
                        onChangeText={setCantidad}
                        keyboardType="decimal-pad"
                      />

                      {calcularArticulo() && (
                        <View style={styles.calcBox}>
                          <Text style={styles.calcDetail}>
                            {calcularArticulo()?.detalle}
                          </Text>
                          <Text style={styles.calcTotal}>
                            {dinero(calcularArticulo()!.total)}
                          </Text>
                        </View>
                      )}

                      <AnimatedPressable
                        style={styles.secondaryBtn}
                        haptic="light"
                        onPress={agregarProducto}
                      >
                        <Ionicons
                          name="add-circle-outline"
                          size={20}
                          color={IOS_COLORS.primaryDark}
                        />
                        <Text style={styles.secondaryBtnText}>
                          Agregar producto a la compra
                        </Text>
                      </AnimatedPressable>
                    </View>
                  )}

                  {/* Monto directo */}
                  <View style={styles.directBox}>
                    <AnimatedPressable
                      style={styles.directToggle}
                      haptic="selection"
                      onPress={() =>
                        setMostrarMontoDirecto(!mostrarMontoDirecto)
                      }
                    >
                      <View style={styles.flex}>
                        <Text style={styles.optionText}>
                          Agregar monto directo
                        </Text>
                        <Text style={styles.optionDesc}>
                          Para otros gastos o importes rápidos
                        </Text>
                      </View>
                      <Ionicons
                        name={mostrarMontoDirecto ? 'remove-circle-outline' : 'add-circle-outline'}
                        size={24}
                        color={IOS_COLORS.primary}
                      />
                    </AnimatedPressable>

                    {mostrarMontoDirecto && (
                      <View style={styles.directBody}>
                        <Text style={styles.label}>Descripción</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="Ej. Otro gasto"
                          placeholderTextColor={IOS_COLORS.textTertiary}
                          value={conceptoDirecto}
                          onChangeText={setConceptoDirecto}
                        />
                        <Text style={styles.label}>Monto en soles (S/)</Text>
                        <TextInput
                          style={styles.input}
                          placeholder="Ej. 25.00"
                          placeholderTextColor={IOS_COLORS.textTertiary}
                          value={montoDirecto}
                          onChangeText={setMontoDirecto}
                          keyboardType="decimal-pad"
                        />
                        <AnimatedPressable
                          style={styles.secondaryBtn}
                          haptic="light"
                          onPress={agregarMontoDirecto}
                        >
                          <Ionicons
                            name="add-circle-outline"
                            size={20}
                            color={IOS_COLORS.primaryDark}
                          />
                          <Text style={styles.secondaryBtnText}>
                            Agregar monto
                          </Text>
                        </AnimatedPressable>
                      </View>
                    )}
                  </View>

                  {!!articulos.length && (
                    <View style={styles.itemsBox}>
                      <Text style={styles.itemsTitle}>
                        Productos de esta compra ({articulos.length})
                      </Text>
                      {articulos.map((a) => (
                        <View key={a.id} style={styles.itemRow}>
                          <ProductImage
                            uri={a.imagen_url}
                            productName={a.producto}
                            size={44}
                            borderRadius={10}
                          />
                          <View style={[styles.flex, { marginLeft: 10 }]}>
                            <Text style={styles.itemName}>{a.producto}</Text>
                            <Text style={styles.itemQty}>{a.cantidad}</Text>
                          </View>
                          <Text style={styles.itemPrice}>
                            {dinero(a.precio)}
                          </Text>
                          <AnimatedPressable
                            style={styles.removeBtn}
                            haptic="light"
                            onPress={() =>
                              setArticulos((actuales) =>
                                actuales.filter((x) => x.id !== a.id)
                              )
                            }
                          >
                            <Ionicons
                              name="trash-outline"
                              size={20}
                              color={IOS_COLORS.danger}
                            />
                          </AnimatedPressable>
                        </View>
                      ))}
                      <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>
                          {dinero(totalFormulario)}
                        </Text>
                      </View>
                    </View>
                  )}

                  <AnimatedPressable
                    style={[styles.saveBtn, guardando && styles.disabled]}
                    haptic="medium"
                    onPress={guardarDeuda}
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
                        <Text style={styles.saveBtnText}>Registrar compra</Text>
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
  body: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  content: { paddingHorizontal: 20, paddingTop: 6 },
  summaryCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 20,
    marginBottom: 16,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.045,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  summaryKicker: {
    color: IOS_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  pendingHero: {
    color: IOS_COLORS.danger,
    fontSize: 30,
    fontWeight: '900',
    marginTop: 4,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  summaryCol: { flex: 1 },
  summaryLabel: { color: IOS_COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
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
    marginBottom: 16,
  },
  loadingBox: { alignItems: 'center', paddingVertical: 56, gap: 14 },
  loadingText: { color: IOS_COLORS.textSecondary, fontSize: 16, fontWeight: '600' },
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
  emptyText: {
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
    gap: 8,
    marginTop: 20,
  },
  emptyButtonText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  clientCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  clientTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: IOS_COLORS.primary, fontSize: 22, fontWeight: '800' },
  clientInfo: { flex: 1, marginLeft: 14, gap: 2 },
  clientName: { color: IOS_COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  clientPhone: { color: IOS_COLORS.textSecondary, fontSize: 15 },
  purchaseCount: {
    color: IOS_COLORS.primary,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  chevronCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: IOS_COLORS.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 14,
  },
  amountsRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  amountCol: { flex: 1 },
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
  balanceValue: {
    color: IOS_COLORS.danger,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 3,
  },
  progressBg: {
    height: 8,
    backgroundColor: IOS_COLORS.surfaceMuted,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 14,
  },
  progressFill: { height: 8, backgroundColor: IOS_COLORS.accent, borderRadius: 6 },
  openHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 12,
  },
  openHint: { color: IOS_COLORS.primary, fontSize: 15, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    backgroundColor: IOS_COLORS.overlay,
    justifyContent: 'flex-end',
  },
  modalKeyboard: { width: '100%', maxHeight: '94%' },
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
    marginTop: 16,
    marginBottom: 8,
  },
  select: {
    minHeight: IOS_TOUCH.inputHeight,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    borderRadius: IOS_RADIUS.sm,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: IOS_COLORS.background,
  },
  selectText: { color: IOS_COLORS.textPrimary, fontSize: 17, fontWeight: '600' },
  placeholder: { color: IOS_COLORS.textTertiary, fontSize: 17 },
  optionsBox: {
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    borderRadius: IOS_RADIUS.md,
    marginTop: 8,
    overflow: 'hidden',
    backgroundColor: IOS_COLORS.surface,
  },
  optionSearch: {
    height: IOS_TOUCH.minHeight,
    paddingHorizontal: 14,
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
    backgroundColor: IOS_COLORS.background,
  },
  optionItem: {
    minHeight: IOS_TOUCH.minHeight,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.separator,
  },
  productOptionRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionText: { color: IOS_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  optionDesc: { color: IOS_COLORS.textSecondary, fontSize: 14, marginTop: 2 },
  noOptions: { color: IOS_COLORS.textSecondary, padding: 14, fontSize: 15 },
  productForm: {
    marginTop: 14,
    padding: 16,
    backgroundColor: IOS_COLORS.primaryTint,
    borderRadius: IOS_RADIUS.md,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  selectedProductHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  selectedName: { color: IOS_COLORS.textPrimary, fontWeight: '800', fontSize: 17 },
  selectedPrice: {
    color: IOS_COLORS.primary,
    fontWeight: '700',
    fontSize: 15,
    marginTop: 2,
  },
  row: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  modeBtn: {
    flex: 1,
    minHeight: IOS_TOUCH.minHeight,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    borderRadius: IOS_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: IOS_COLORS.surface,
  },
  modeBtnActive: {
    backgroundColor: IOS_COLORS.primary,
    borderColor: IOS_COLORS.primary,
  },
  modeText: { color: IOS_COLORS.textSecondary, fontSize: 15, fontWeight: '700' },
  modeTextActive: { color: IOS_COLORS.textOnPrimary },
  input: {
    height: IOS_TOUCH.inputHeight,
    borderWidth: 1.5,
    borderColor: IOS_COLORS.border,
    borderRadius: IOS_RADIUS.sm,
    paddingHorizontal: 16,
    color: IOS_COLORS.textPrimary,
    backgroundColor: IOS_COLORS.surface,
    fontSize: 17,
  },
  calcBox: {
    backgroundColor: IOS_COLORS.surface,
    padding: 14,
    borderRadius: IOS_RADIUS.sm,
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  calcDetail: { color: IOS_COLORS.textSecondary, fontSize: 16, fontWeight: '600' },
  calcTotal: { color: IOS_COLORS.primary, fontSize: 20, fontWeight: '900' },
  secondaryBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    backgroundColor: IOS_COLORS.primarySoft,
    borderRadius: IOS_RADIUS.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 14,
  },
  secondaryBtnText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
  },
  directBox: {
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    borderRadius: IOS_RADIUS.md,
    marginTop: 18,
    overflow: 'hidden',
    backgroundColor: IOS_COLORS.background,
  },
  directToggle: {
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  directBody: { paddingHorizontal: 14, paddingBottom: 14 },
  itemsBox: {
    backgroundColor: IOS_COLORS.primaryTint,
    padding: 16,
    borderRadius: IOS_RADIUS.md,
    marginTop: 18,
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
  },
  itemsTitle: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: IOS_COLORS.border,
  },
  itemName: { color: IOS_COLORS.textPrimary, fontSize: 16, fontWeight: '700' },
  itemQty: { color: IOS_COLORS.textSecondary, fontSize: 14, marginTop: 2 },
  itemPrice: {
    color: IOS_COLORS.primaryDark,
    fontSize: 16,
    fontWeight: '800',
    marginRight: 8,
  },
  removeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: IOS_COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  totalLabel: { color: IOS_COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  totalValue: { color: IOS_COLORS.primary, fontSize: 22, fontWeight: '900' },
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
