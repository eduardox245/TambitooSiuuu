import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/animated-pressable';
import { pausarBloqueoPorSistema } from '@/components/auth-gate';
import { IosScreenHeader } from '@/components/ios-screen-header';
import { ProductImage } from '@/components/product-image';
import { IOS_COLORS, IOS_RADIUS, IOS_TOUCH } from '@/constants/colors';
import {
  AbonoIA,
  ClienteIA,
  consultarAsistenteIA,
  consultarAsistenteIAAudio,
  ContextoNegocioIA,
  CuentaIA,
  ItemPropuestoIA,
  ProductoIA,
} from '@/lib/asistente-ia';
import { supabase } from '@/lib/supabase';

type CompraPropuestaEstado = {
  clienteId: number | null;
  clienteNombre: string | null;
  items: ItemPropuestoIA[];
  total: number;
  guardada?: boolean;
};

type ProductoPropuestoEstado = {
  accion: 'crear' | 'actualizar';
  productoId: number | null;
  nombre: string;
  tipoVenta: 'unidad' | 'kilo';
  precio: number;
  guardado?: boolean;
};

type MensajeChat = {
  id: string;
  emisor: 'usuario' | 'ia';
  texto: string;
  esAudio?: boolean;
  duracionSeg?: number;
  transcripcion?: string | null;
  fuente?: 'gemini' | 'local';
  compra?: CompraPropuestaEstado;
  producto?: ProductoPropuestoEstado;
};

const SUGERENCIAS = [
  '¿Quién me debe más?',
  '¿Cuánto me deben en total?',
  '¿Cuánto cobré esta semana?',
  '¿Cuántos productos tengo?',
];

const TAMBITOO_LOGO = require('../../assets/images/icon.png');

// Preset de voz nítido y ligero en formato .m4a (MPEG-4/AAC) para iOS y Android
const VOICE_RECORDING_OPTIONS = {
  ...RecordingPresets.HIGH_QUALITY,
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
};

const dinero = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

const formatearDuracion = (segundos: number) => {
  const min = Math.floor(segundos / 60);
  const seg = segundos % 60;
  return `${min}:${seg < 10 ? '0' : ''}${seg}`;
};

export default function AsistenteScreen() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const msgCounterRef = useRef(1);
  const nextId = (prefijo: string) => {
    msgCounterRef.current += 1;
    return `${prefijo}-${msgCounterRef.current}`;
  };

  const [contexto, setContexto] = useState<ContextoNegocioIA | null>(null);
  const [cargandoContexto, setCargandoContexto] = useState(true);
  const [pensando, setPensando] = useState(false);
  const [guardandoId, setGuardandoId] = useState<string | null>(null);
  const [textoInput, setTextoInput] = useState('');
  const [grabando, setGrabando] = useState(false);
  const [segundosGrabacion, setSegundosGrabacion] = useState(0);
  const audioRecorder = useAudioRecorder(VOICE_RECORDING_OPTIONS);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([
    {
      id: 'bienvenida',
      emisor: 'ia',
      texto:
        '¡Hola! Soy tu asistente TAMBITOO IA.\n\nPuedes hablarme por audio o texto para:\n• Preguntar por tu negocio ("¿Quién me debe más?").\n• Anotar una compra ("María llevó 2 Inca Kola 3L").\n• Agregar o cambiar productos ("Agrega Galleta Oreo a 1.50").',
    },
  ]);

  const cargarContexto = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [rClientes, rProdInicial, rDeudas, rAbonos] = await Promise.all([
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
          .select('id,deudor_id,precio')
          .eq('owner_id', user.id),
        supabase
          .from('abonos')
          .select('deudor_id,deuda_id,monto,fecha_abono')
          .eq('owner_id', user.id)
          .order('fecha_abono', { ascending: false }),
      ]);

      let productos: ProductoIA[] = [];
      if (rProdInicial.error) {
        const fallback = await supabase
          .from('productos')
          .select('id,nombre,tipo,precio')
          .eq('owner_id', user.id)
          .order('nombre', { ascending: true });
        productos = (fallback.data || []) as ProductoIA[];
      } else {
        productos = (rProdInicial.data || []) as ProductoIA[];
      }

      const clientes = (rClientes.data || []) as ClienteIA[];
      const deudas = rDeudas.data || [];
      const abonosRaw = rAbonos.data || [];

      const mapaClientes = new Map<number, string>();
      clientes.forEach((c) => mapaClientes.set(c.id, c.nombre));

      const cuentas: CuentaIA[] = clientes
        .map((cliente) => {
          const comprasCli = deudas.filter((d: any) => d.deudor_id === cliente.id);
          const idsDeudas = new Set(comprasCli.map((d: any) => d.id));
          const totalComprado = comprasCli.reduce(
            (acc: number, d: any) => acc + Number(d.precio || 0),
            0
          );
          const totalAbonado = abonosRaw
            .filter((a: any) => idsDeudas.has(a.deuda_id))
            .reduce((acc: number, a: any) => acc + Number(a.monto || 0), 0);

          return {
            clienteId: cliente.id,
            clienteNombre: cliente.nombre,
            totalComprado,
            totalAbonado,
            saldo: Math.max(0, totalComprado - totalAbonado),
          };
        })
        .filter((c) => c.totalComprado > 0);

      const abonos: AbonoIA[] = abonosRaw.map((a: any) => ({
        monto: Number(a.monto || 0),
        fecha_abono: a.fecha_abono,
        clienteNombre: mapaClientes.get(a.deudor_id) || 'Cliente',
      }));

      const totalDeudas = deudas.reduce(
        (acc: number, d: any) => acc + Number(d.precio || 0),
        0
      );
      const totalCobrado = abonosRaw.reduce(
        (acc: number, a: any) => acc + Number(a.monto || 0),
        0
      );

      setContexto({
        clientes,
        productos,
        cuentas,
        abonos,
        totalPorCobrar: Math.max(0, totalDeudas - totalCobrado),
        totalCobrado,
      });
    } catch {
      Alert.alert(
        'Sin conexión',
        'No se pudieron cargar los datos de tu negocio.'
      );
    } finally {
      setCargandoContexto(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await cargarContexto();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [cargarContexto]);

  useEffect(() => {
    if (!grabando) return;
    const intervalo = setInterval(() => {
      setSegundosGrabacion((s) => s + 1);
    }, 1000);
    return () => clearInterval(intervalo);
  }, [grabando]);

  const iniciarGrabacion = async () => {
    if (pensando || cargandoContexto) return;
    pausarBloqueoPorSistema(true);
    try {
      const permiso = await requestRecordingPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert(
          'Permiso de micrófono',
          'Activa el acceso al micrófono en los ajustes de tu celular para enviar notas de voz.'
        );
        return;
      }

      try {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
      } catch {
        // Algunos equipos Android omiten ciertas banderas de modo de audio; continuamos.
      }

      await audioRecorder.prepareToRecordAsync(VOICE_RECORDING_OPTIONS);
      audioRecorder.record();
      setSegundosGrabacion(0);
      setGrabando(true);

      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }
    } catch (err: any) {
      const detalle = err?.message ? `\n\nDetalle: ${err.message}` : '';
      Alert.alert(
        'Micrófono no disponible',
        `No se pudo iniciar la grabación en este dispositivo.${detalle}`
      );
    } finally {
      setTimeout(() => pausarBloqueoPorSistema(false), 800);
    }
  };

  const cancelarGrabacion = async () => {
    try {
      if (grabando) {
        await audioRecorder.stop();
      }
    } catch {
      // Ignorar si ya estaba detenido.
    } finally {
      setGrabando(false);
      setSegundosGrabacion(0);
    }
  };

  const enviarGrabacion = async () => {
    if (!grabando || !contexto) return;
    const duracion = Math.max(1, segundosGrabacion);

    try {
      await audioRecorder.stop();
      setGrabando(false);
      setSegundosGrabacion(0);

      // En algunos equipos Android el archivo .m4a termina de cerrarse unos ms después de stop()
      await new Promise((resolve) => setTimeout(resolve, 180));

      const uri = audioRecorder.uri;
      if (!uri) {
        Alert.alert('Audio vacío', 'No se pudo capturar la nota de voz.');
        return;
      }

      const idUsuario = nextId('audio');
      setMensajes((prev) => [
        ...prev,
        {
          id: idUsuario,
          emisor: 'usuario',
          texto: `Nota de voz (${formatearDuracion(duracion)})`,
          esAudio: true,
          duracionSeg: duracion,
        },
      ]);
      setPensando(true);
      desplazarAbajo();

      const respuesta = await consultarAsistenteIAAudio(uri, contexto);

      if (respuesta.transcripcion) {
        setMensajes((prev) =>
          prev.map((m) =>
            m.id === idUsuario
              ? { ...m, transcripcion: respuesta.transcripcion }
              : m
          )
        );
      }

      const msgIA: MensajeChat =
        respuesta.tipo === 'compra_propuesta'
          ? {
              id: nextId('ia'),
              emisor: 'ia',
              texto: respuesta.texto,
              fuente: respuesta.fuente,
              compra: {
                clienteId: respuesta.clienteId,
                clienteNombre: respuesta.clienteNombre,
                items: respuesta.items,
                total: respuesta.total,
                guardada: false,
              },
            }
          : respuesta.tipo === 'producto_propuesto'
            ? {
                id: nextId('ia'),
                emisor: 'ia',
                texto: respuesta.texto,
                fuente: respuesta.fuente,
                producto: {
                  accion: respuesta.accion,
                  productoId: respuesta.productoId,
                  nombre: respuesta.nombre,
                  tipoVenta: respuesta.tipoVenta,
                  precio: respuesta.precio,
                  guardado: false,
                },
              }
            : {
                id: nextId('ia'),
                emisor: 'ia',
                texto: respuesta.texto,
                fuente: respuesta.fuente,
              };

      setMensajes((prev) => [...prev, msgIA]);
      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      desplazarAbajo();
    } catch {
      setGrabando(false);
      setMensajes((prev) => [
        ...prev,
        {
          id: nextId('err'),
          emisor: 'ia',
          texto: 'No se pudo procesar tu nota de voz. Inténtalo de nuevo.',
        },
      ]);
    } finally {
      setPensando(false);
    }
  };

  const desplazarAbajo = () => {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
  };

  const enviarMensaje = async (textoPersonalizado?: string) => {
    const limpio = (textoPersonalizado ?? textoInput).trim();
    if (!limpio || pensando) return;

    if (!contexto) {
      Alert.alert('Un momento', 'Aún estoy cargando los datos de tu bodega.');
      return;
    }

    const msgUsuario: MensajeChat = {
      id: nextId('u'),
      emisor: 'usuario',
      texto: limpio,
    };

    setMensajes((prev) => [...prev, msgUsuario]);
    if (!textoPersonalizado) setTextoInput('');
    setPensando(true);
    desplazarAbajo();

    try {
      const respuesta = await consultarAsistenteIA(limpio, contexto);

      const msgIA: MensajeChat =
        respuesta.tipo === 'compra_propuesta'
          ? {
              id: nextId('ia'),
              emisor: 'ia',
              texto: respuesta.texto,
              fuente: respuesta.fuente,
              compra: {
                clienteId: respuesta.clienteId,
                clienteNombre: respuesta.clienteNombre,
                items: respuesta.items,
                total: respuesta.total,
                guardada: false,
              },
            }
          : respuesta.tipo === 'producto_propuesto'
            ? {
                id: nextId('ia'),
                emisor: 'ia',
                texto: respuesta.texto,
                fuente: respuesta.fuente,
                producto: {
                  accion: respuesta.accion,
                  productoId: respuesta.productoId,
                  nombre: respuesta.nombre,
                  tipoVenta: respuesta.tipoVenta,
                  precio: respuesta.precio,
                  guardado: false,
                },
              }
            : {
                id: nextId('ia'),
                emisor: 'ia',
                texto: respuesta.texto,
                fuente: respuesta.fuente,
              };

      setMensajes((prev) => [...prev, msgIA]);
      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      desplazarAbajo();
    } catch {
      setMensajes((prev) => [
        ...prev,
        {
          id: nextId('err'),
          emisor: 'ia',
          texto: 'Ocurrió un problema al procesar tu mensaje. Inténtalo de nuevo.',
        },
      ]);
    } finally {
      setPensando(false);
    }
  };

  const cambiarTipoProductoPropuesto = (
    msgId: string,
    nuevoTipo: 'unidad' | 'kilo'
  ) => {
    setMensajes((prev) =>
      prev.map((m) =>
        m.id === msgId && m.producto
          ? { ...m, producto: { ...m.producto, tipoVenta: nuevoTipo } }
          : m
      )
    );
  };

  const confirmarGuardarProducto = async (
    msgId: string,
    prod: ProductoPropuestoEstado
  ) => {
    if (!prod.nombre.trim() || !Number.isFinite(prod.precio) || prod.precio <= 0) {
      Alert.alert(
        'Datos incompletos',
        'El producto necesita nombre y un precio mayor a cero.'
      );
      return;
    }

    try {
      setGuardandoId(msgId);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) throw new Error('Inicia sesión nuevamente.');

      if (prod.accion === 'actualizar' && prod.productoId) {
        const { error } = await supabase
          .from('productos')
          .update({
            nombre: prod.nombre.trim(),
            tipo: prod.tipoVenta,
            precio: Number(prod.precio.toFixed(2)),
          })
          .eq('id', prod.productoId)
          .eq('owner_id', user.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('productos').insert({
          nombre: prod.nombre.trim(),
          tipo: prod.tipoVenta,
          precio: Number(prod.precio.toFixed(2)),
          owner_id: user.id,
        });

        if (error) throw error;
      }

      setMensajes((prev) =>
        prev.map((m) =>
          m.id === msgId && m.producto
            ? { ...m, producto: { ...m.producto, guardado: true } }
            : m
        )
      );

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      await cargarContexto();
      Alert.alert(
        prod.accion === 'actualizar'
          ? '¡Precio actualizado!'
          : '¡Producto agregado!',
        `${prod.nombre} (${dinero(prod.precio)} / ${
          prod.tipoVenta === 'kilo' ? 'kg' : 'unidad'
        }) ya está en tu catálogo.`
      );
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo guardar',
        error?.message || 'Inténtalo nuevamente.'
      );
    } finally {
      setGuardandoId(null);
    }
  };

  const seleccionarClienteEnCompra = (msgId: string, cliente: ClienteIA) => {
    setMensajes((prev) =>
      prev.map((m) =>
        m.id === msgId && m.compra
          ? {
              ...m,
              compra: {
                ...m.compra,
                clienteId: cliente.id,
                clienteNombre: cliente.nombre,
              },
            }
          : m
      )
    );
  };

  const confirmarGuardarCompra = async (msgId: string, compra: CompraPropuestaEstado) => {
    if (!compra.clienteId) {
      Alert.alert(
        'Elige un cliente',
        'Toca el nombre de un cliente arriba antes de guardar la compra.'
      );
      return;
    }

    try {
      setGuardandoId(msgId);
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) throw new Error('Inicia sesión nuevamente.');

      const total = Number(compra.total.toFixed(2));
      const { data: nueva, error: errorDeuda } = await supabase
        .from('deudas')
        .insert({
          deudor_id: compra.clienteId,
          producto: `Compra (${compra.items.length} productos)`,
          cantidad: `${compra.items.length} productos`,
          precio: total,
          owner_id: user.id,
        })
        .select('id')
        .single();

      if (errorDeuda || !nueva) {
        throw errorDeuda || new Error('No se pudo registrar la compra.');
      }

      const detalles = compra.items.map((a) => ({
        deuda_id: nueva.id,
        producto: a.producto,
        cantidad: a.cantidad,
        precio: Number(a.precio.toFixed(2)),
        owner_id: user.id,
      }));

      const { error: errorDet } = await supabase
        .from('detalle_deudas')
        .insert(detalles);
      if (errorDet) {
        await supabase
          .from('deudas')
          .delete()
          .eq('id', nueva.id)
          .eq('owner_id', user.id);
        throw errorDet;
      }

      setMensajes((prev) =>
        prev.map((m) =>
          m.id === msgId && m.compra
            ? { ...m, compra: { ...m.compra, guardada: true } }
            : m
        )
      );

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      await cargarContexto();
      Alert.alert(
        '¡Compra guardada!',
        `Se registró ${dinero(total)} en la cuenta de ${compra.clienteNombre}.`
      );
    } catch (error: any) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      Alert.alert(
        'No se pudo guardar',
        error?.message || 'Inténtalo nuevamente.'
      );
    } finally {
      setGuardandoId(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <IosScreenHeader
          title="Asistente IA"
          subtitle="Pregunta o anota compras fácil"
          rightIcon="sparkles"
        />

        {/* Sugerencias rápidas en 1 toque */}
        <View style={styles.suggestionsWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.suggestionsList}
          >
            {SUGERENCIAS.map((sug) => (
              <AnimatedPressable
                key={sug}
                style={styles.suggestionChip}
                haptic="selection"
                onPress={() => void enviarMensaje(sug)}
                disabled={pensando || cargandoContexto}
              >
                <Ionicons
                  name="sparkles-outline"
                  size={15}
                  color={IOS_COLORS.primary}
                />
                <Text style={styles.suggestionText}>{sug}</Text>
              </AnimatedPressable>
            ))}
          </ScrollView>
        </View>

        {cargandoContexto ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={IOS_COLORS.primary} />
            <Text style={styles.loadingText}>
              Conectando con los datos de tu bodega...
            </Text>
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={styles.chatScroll}
            contentContainerStyle={styles.chatContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {mensajes.map((msg) => {
              const esUsuario = msg.emisor === 'usuario';
              return (
                <Animated.View
                  key={msg.id}
                  entering={FadeInDown.duration(260).springify().damping(20)}
                  style={[
                    styles.msgRow,
                    esUsuario ? styles.msgRowUser : styles.msgRowIA,
                  ]}
                >
                  {!esUsuario && (
                    <Image
                      source={TAMBITOO_LOGO}
                      style={styles.iaAvatar}
                      contentFit="cover"
                    />
                  )}

                  <View style={styles.bubbleWrap}>
                    <View
                      style={[
                        styles.bubble,
                        esUsuario ? styles.bubbleUser : styles.bubbleIA,
                      ]}
                    >
                      {msg.esAudio ? (
                        <View style={styles.audioBubbleContent}>
                          <View style={styles.audioRow}>
                            <Ionicons name="mic" size={18} color="#FFD859" />
                            <Text style={[styles.bubbleText, styles.bubbleTextUser]}>
                              {msg.texto}
                            </Text>
                          </View>
                          {msg.transcripcion ? (
                            <Text style={styles.transcriptionText}>
                              &quot;{msg.transcripcion}&quot;
                            </Text>
                          ) : null}
                        </View>
                      ) : (
                        <Text
                          style={[
                            styles.bubbleText,
                            esUsuario
                              ? styles.bubbleTextUser
                              : styles.bubbleTextIA,
                          ]}
                        >
                          {msg.texto}
                        </Text>
                      )}
                    </View>

                    {/* Tarjeta interactiva para confirmar producto nuevo / actualizado */}
                    {msg.producto && (
                      <View style={styles.compraCard}>
                        <View style={styles.compraHeader}>
                          <Text style={styles.compraKicker}>
                            {msg.producto.accion === 'actualizar'
                              ? 'ACTUALIZAR PRODUCTO'
                              : 'PRODUCTO NUEVO'}
                          </Text>
                          {msg.producto.guardado && (
                            <View style={styles.savedPill}>
                              <Ionicons
                                name="checkmark-circle"
                                size={15}
                                color={IOS_COLORS.success}
                              />
                              <Text style={styles.savedText}>Guardado</Text>
                            </View>
                          )}
                        </View>

                        <View style={styles.clienteRow}>
                          <Ionicons
                            name="cube-outline"
                            size={24}
                            color={IOS_COLORS.primary}
                          />
                          <Text style={styles.clienteName}>
                            {msg.producto.nombre}
                          </Text>
                        </View>

                        {!msg.producto.guardado && (
                          <View style={styles.tipoToggleRow}>
                            <AnimatedPressable
                              style={[
                                styles.tipoChip,
                                msg.producto.tipoVenta === 'unidad' &&
                                  styles.tipoChipActive,
                              ]}
                              haptic="selection"
                              onPress={() =>
                                cambiarTipoProductoPropuesto(msg.id, 'unidad')
                              }
                            >
                              <Text
                                style={[
                                  styles.tipoChipText,
                                  msg.producto.tipoVenta === 'unidad' &&
                                    styles.tipoChipTextActive,
                                ]}
                              >
                                Por unidad
                              </Text>
                            </AnimatedPressable>

                            <AnimatedPressable
                              style={[
                                styles.tipoChip,
                                msg.producto.tipoVenta === 'kilo' &&
                                  styles.tipoChipActive,
                              ]}
                              haptic="selection"
                              onPress={() =>
                                cambiarTipoProductoPropuesto(msg.id, 'kilo')
                              }
                            >
                              <Text
                                style={[
                                  styles.tipoChipText,
                                  msg.producto.tipoVenta === 'kilo' &&
                                    styles.tipoChipTextActive,
                                ]}
                              >
                                Por kilo
                              </Text>
                            </AnimatedPressable>
                          </View>
                        )}

                        <View style={styles.divider} />

                        <View style={styles.totalRow}>
                          <Text style={styles.totalLabel}>
                            Precio ({msg.producto.tipoVenta === 'kilo' ? 'kg' : 'unid'})
                          </Text>
                          <Text style={styles.totalValue}>
                            {dinero(msg.producto.precio)}
                          </Text>
                        </View>

                        {!msg.producto.guardado && (
                          <AnimatedPressable
                            style={{ marginTop: 14 }}
                            haptic="medium"
                            onPress={() =>
                              void confirmarGuardarProducto(msg.id, msg.producto!)
                            }
                            disabled={guardandoId === msg.id}
                          >
                            <LinearGradient
                              colors={['#5D248C', '#8C3AC8']}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={styles.confirmBtn}
                            >
                              {guardandoId === msg.id ? (
                                <ActivityIndicator color="#FFFFFF" />
                              ) : (
                                <>
                                  <Ionicons
                                    name="checkmark-circle-outline"
                                    size={22}
                                    color="#FFFFFF"
                                  />
                                  <Text style={styles.confirmBtnText}>
                                    {msg.producto.accion === 'actualizar'
                                      ? 'Actualizar precio'
                                      : 'Guardar producto'}
                                  </Text>
                                </>
                              )}
                            </LinearGradient>
                          </AnimatedPressable>
                        )}
                      </View>
                    )}

                    {/* Tarjeta interactiva para confirmar compra propuesta */}
                    {msg.compra && (
                      <View style={styles.compraCard}>
                        <View style={styles.compraHeader}>
                          <Text style={styles.compraKicker}>
                            COMPRA DETECTADA
                          </Text>
                          {msg.compra.guardada && (
                            <View style={styles.savedPill}>
                              <Ionicons
                                name="checkmark-circle"
                                size={15}
                                color={IOS_COLORS.success}
                              />
                              <Text style={styles.savedText}>Guardada</Text>
                            </View>
                          )}
                        </View>

                        {msg.compra.clienteNombre ? (
                          <View style={styles.clienteRow}>
                            <Ionicons
                              name="person-circle-outline"
                              size={22}
                              color={IOS_COLORS.primary}
                            />
                            <Text style={styles.clienteName}>
                              {msg.compra.clienteNombre}
                            </Text>
                          </View>
                        ) : (
                          <View style={styles.pickClientBox}>
                            <Text style={styles.pickClientTitle}>
                              Elige el cliente:
                            </Text>
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={{ gap: 8 }}
                            >
                              {(contexto?.clientes || []).slice(0, 15).map((cli) => (
                                <AnimatedPressable
                                  key={cli.id}
                                  style={styles.clientChip}
                                  haptic="selection"
                                  onPress={() =>
                                    seleccionarClienteEnCompra(msg.id, cli)
                                  }
                                >
                                  <Text style={styles.clientChipText}>
                                    {cli.nombre}
                                  </Text>
                                </AnimatedPressable>
                              ))}
                            </ScrollView>
                          </View>
                        )}

                        <View style={styles.divider} />

                        {msg.compra.items.map((item, idx) => (
                          <View
                            key={`${item.productoId}-${idx}`}
                            style={styles.itemRow}
                          >
                            <ProductImage
                              uri={item.imagen_url}
                              size={42}
                              borderRadius={10}
                            />
                            <View style={[styles.flex, { marginLeft: 10 }]}>
                              <Text style={styles.itemName}>
                                {item.producto}
                              </Text>
                              <Text style={styles.itemQty}>
                                {item.cantidad}
                              </Text>
                            </View>
                            <Text style={styles.itemPrice}>
                              {dinero(item.precio)}
                            </Text>
                          </View>
                        ))}

                        <View style={styles.divider} />

                        <View style={styles.totalRow}>
                          <Text style={styles.totalLabel}>Total</Text>
                          <Text style={styles.totalValue}>
                            {dinero(msg.compra.total)}
                          </Text>
                        </View>

                        {!msg.compra.guardada && (
                          <AnimatedPressable
                            style={{ marginTop: 14 }}
                            haptic="medium"
                            onPress={() =>
                              void confirmarGuardarCompra(msg.id, msg.compra!)
                            }
                            disabled={guardandoId === msg.id}
                          >
                            <LinearGradient
                              colors={['#10B981', '#059669']}
                              start={{ x: 0, y: 0 }}
                              end={{ x: 1, y: 0 }}
                              style={styles.confirmBtn}
                            >
                              {guardandoId === msg.id ? (
                                <ActivityIndicator color="#FFFFFF" />
                              ) : (
                                <>
                                  <Ionicons
                                    name="checkmark-circle-outline"
                                    size={22}
                                    color="#FFFFFF"
                                  />
                                  <Text style={styles.confirmBtnText}>
                                    Guardar compra
                                  </Text>
                                </>
                              )}
                            </LinearGradient>
                          </AnimatedPressable>
                        )}
                      </View>
                    )}
                  </View>
                </Animated.View>
              );
            })}

            {pensando && (
              <View style={styles.thinkingRow}>
                <ActivityIndicator size="small" color={IOS_COLORS.primary} />
                <Text style={styles.thinkingText}>Pensando...</Text>
              </View>
            )}
          </ScrollView>
        )}

        {/* Barra inferior: texto o grabación de nota de voz */}
        <View
          style={[
            styles.inputBar,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          {grabando ? (
            <View style={styles.recordingRow}>
              <AnimatedPressable
                style={styles.cancelRecBtn}
                haptic="light"
                onPress={() => void cancelarGrabacion()}
                accessibilityRole="button"
                accessibilityLabel="Cancelar grabación"
              >
                <Ionicons name="trash-outline" size={22} color={IOS_COLORS.danger} />
              </AnimatedPressable>

              <View style={styles.recordingStatus}>
                <View style={styles.recDot} />
                <Text style={styles.recText}>
                  Grabando · {formatearDuracion(segundosGrabacion)}
                </Text>
              </View>

              <AnimatedPressable
                haptic="medium"
                onPress={() => void enviarGrabacion()}
                accessibilityRole="button"
                accessibilityLabel="Enviar nota de voz"
              >
                <LinearGradient
                  colors={['#10B981', '#059669']}
                  style={styles.sendAudioBtn}
                >
                  <Ionicons name="send" size={18} color="#FFFFFF" />
                  <Text style={styles.sendAudioText}>Enviar</Text>
                </LinearGradient>
              </AnimatedPressable>
            </View>
          ) : (
            <>
              <TextInput
                style={styles.textInput}
                placeholder="Escribe o toca el micrófono..."
                placeholderTextColor={IOS_COLORS.textTertiary}
                value={textoInput}
                onChangeText={setTextoInput}
                multiline
                maxLength={300}
                returnKeyType="send"
                onSubmitEditing={() => void enviarMensaje()}
              />

              {textoInput.trim().length > 0 ? (
                <AnimatedPressable
                  haptic="medium"
                  onPress={() => void enviarMensaje()}
                  disabled={pensando || cargandoContexto}
                  accessibilityRole="button"
                  accessibilityLabel="Enviar mensaje"
                >
                  <LinearGradient
                    colors={['#5D248C', '#8C3AC8']}
                    style={styles.sendBtn}
                  >
                    <Ionicons name="arrow-up" size={24} color="#FFFFFF" />
                  </LinearGradient>
                </AnimatedPressable>
              ) : (
                <AnimatedPressable
                  haptic="medium"
                  onPress={() => void iniciarGrabacion()}
                  disabled={pensando || cargandoContexto}
                  accessibilityRole="button"
                  accessibilityLabel="Grabar nota de voz"
                >
                  <LinearGradient
                    colors={['#5D248C', '#8C3AC8']}
                    style={styles.sendBtn}
                  >
                    <Ionicons name="mic" size={24} color="#FFFFFF" />
                  </LinearGradient>
                </AnimatedPressable>
              )}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: IOS_COLORS.background },
  suggestionsWrap: {
    paddingBottom: 10,
  },
  suggestionsList: {
    paddingHorizontal: 20,
    gap: 8,
  },
  suggestionChip: {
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
  suggestionText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  loadingText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  chatScroll: { flex: 1 },
  chatContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 20,
    gap: 14,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  msgRowIA: {
    justifyContent: 'flex-start',
  },
  iaAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    marginTop: 2,
    borderWidth: 1,
    borderColor: 'rgba(166, 8, 159, 0.2)',
  },
  bubbleWrap: {
    maxWidth: '84%',
    gap: 10,
  },
  bubble: {
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  bubbleUser: {
    backgroundColor: IOS_COLORS.primary,
    borderBottomRightRadius: 6,
  },
  bubbleIA: {
    backgroundColor: IOS_COLORS.surface,
    borderBottomLeftRadius: 6,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.04,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  bubbleText: {
    fontSize: 16,
    lineHeight: 23,
  },
  bubbleTextUser: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  bubbleTextIA: {
    color: IOS_COLORS.textPrimary,
    fontWeight: '500',
  },
  compraCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#2B0F47',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  compraHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  compraKicker: {
    color: IOS_COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  savedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: IOS_COLORS.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: IOS_RADIUS.full,
  },
  savedText: {
    color: IOS_COLORS.success,
    fontSize: 13,
    fontWeight: '700',
  },
  clienteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clienteName: {
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  pickClientBox: {
    gap: 8,
  },
  pickClientTitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '700',
  },
  clientChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: IOS_RADIUS.full,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientChipText: {
    color: IOS_COLORS.primaryDark,
    fontSize: 15,
    fontWeight: '700',
  },
  divider: {
    height: 0.5,
    backgroundColor: IOS_COLORS.separator,
    marginVertical: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  itemName: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  itemQty: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  itemPrice: {
    color: IOS_COLORS.primary,
    fontSize: 16,
    fontWeight: '800',
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    color: IOS_COLORS.textSecondary,
    fontSize: 17,
    fontWeight: '700',
  },
  totalValue: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '900',
  },
  confirmBtn: {
    minHeight: IOS_TOUCH.buttonHeight,
    borderRadius: IOS_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 44,
  },
  thinkingText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: IOS_COLORS.surface,
    borderTopWidth: 0.5,
    borderTopColor: IOS_COLORS.separator,
  },
  textInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 110,
    backgroundColor: IOS_COLORS.background,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioBubbleContent: {
    gap: 6,
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  transcriptionText: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 14,
    fontStyle: 'italic',
  },
  recordingRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cancelRecBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: IOS_COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingStatus: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  recDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: IOS_COLORS.danger,
  },
  recText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  sendAudioBtn: {
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  sendAudioText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  tipoToggleRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  tipoChip: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    backgroundColor: IOS_COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipoChipActive: {
    backgroundColor: IOS_COLORS.primarySoft,
  },
  tipoChipText: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  tipoChipTextActive: {
    color: IOS_COLORS.primaryDark,
  },
});
