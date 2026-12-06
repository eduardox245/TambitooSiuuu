import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/animated-pressable';
import { IOS_COLORS, IOS_RADIUS } from '@/constants/colors';
import { supabase } from '@/lib/supabase';

type BentoModule = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  gradient: [string, string];
  glowColor: string;
  tintBg: string;
  route: string;
};

type DashboardStats = {
  totalProductos: number;
  totalClientes: number;
  totalPorCobrar: number;
  totalCobrado: number;
};

const TAMBITOO_LOGO = require('../../../assets/images/icon.png');

const moneda = (valor: number) => `S/ ${Number(valor || 0).toFixed(2)}`;

function obtenerSaludo(): string {
  const hora = new Date().getHours();
  if (hora < 12) return '¡Buenos días!';
  if (hora < 19) return '¡Buenas tardes!';
  return '¡Buenas noches!';
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [stats, setStats] = useState<DashboardStats>({
    totalProductos: 0,
    totalClientes: 0,
    totalPorCobrar: 0,
    totalCobrado: 0,
  });
  const [refrescando, setRefrescando] = useState(false);

  const cargarResumen = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [rProd, rCli, rDeu, rAbo] = await Promise.all([
        supabase
          .from('productos')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', user.id),
        supabase
          .from('deudores')
          .select('id', { count: 'exact', head: true })
          .eq('owner_id', user.id),
        supabase.from('deudas').select('precio').eq('owner_id', user.id),
        supabase.from('abonos').select('monto').eq('owner_id', user.id),
      ]);

      const totalDeudas = (rDeu.data || []).reduce(
        (acc, d: any) => acc + Number(d.precio || 0),
        0
      );
      const totalCobrado = (rAbo.data || []).reduce(
        (acc, a: any) => acc + Number(a.monto || 0),
        0
      );

      setStats({
        totalProductos: rProd.count ?? 0,
        totalClientes: rCli.count ?? 0,
        totalPorCobrar: Math.max(0, totalDeudas - totalCobrado),
        totalCobrado,
      });
    } catch {
      // Silencioso en el dashboard para no interrumpir la entrada.
    } finally {
      setRefrescando(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (activo) await cargarResumen();
    };
    void iniciar();
    return () => {
      activo = false;
    };
  }, [cargarResumen]);

  const modulos: BentoModule[] = [
    {
      icon: 'cube',
      title: 'Productos',
      subtitle:
        stats.totalProductos > 0
          ? `${stats.totalProductos} en catálogo`
          : 'Fotos y precios',
      gradient: ['#7C3AED', '#5B21B6'],
      glowColor: '#7C3AED',
      tintBg: '#F6F1FE',
      route: '/productos',
    },
    {
      icon: 'people',
      title: 'Clientes',
      subtitle:
        stats.totalClientes > 0
          ? `${stats.totalClientes} registrados`
          : 'Lista y teléfonos',
      gradient: ['#2563EB', '#1D4ED8'],
      glowColor: '#2563EB',
      tintBg: '#EFF6FF',
      route: '/clientes',
    },
    {
      icon: 'receipt',
      title: 'Deudas',
      subtitle: 'Compras y cuentas',
      gradient: ['#F43F5E', '#BE123C'],
      glowColor: '#F43F5E',
      tintBg: '#FFF1F2',
      route: '/deudas',
    },
    {
      icon: 'wallet',
      title: 'Abonos',
      subtitle: 'Registrar pagos',
      gradient: ['#10B981', '#047857'],
      glowColor: '#10B981',
      tintBg: '#ECFDF5',
      route: '/abonos',
    },
    {
      icon: 'swap-horizontal',
      title: 'Movimientos',
      subtitle: 'Ingresos y gastos',
      gradient: ['#F59E0B', '#D97706'],
      glowColor: '#F59E0B',
      tintBg: '#FFFBEB',
      route: '/movimientos',
    },
    {
      icon: 'shield-checkmark',
      title: 'Mi cuenta',
      subtitle: 'Perfil y acceso',
      gradient: ['#6366F1', '#4338CA'],
      glowColor: '#6366F1',
      tintBg: '#EEF2FF',
      route: '/cuenta',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 26) + 20 },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refrescando}
            onRefresh={() => {
              setRefrescando(true);
              void cargarResumen();
            }}
            tintColor={IOS_COLORS.primary}
            colors={[IOS_COLORS.primary]}
          />
        }
      >
        {/* Top bar moderno */}
        <View style={styles.topBar}>
          <View>
            <Text style={styles.greeting}>{obtenerSaludo()}</Text>
            <Text style={styles.brand}>TAMBITOO</Text>
          </View>

          <AnimatedPressable
            haptic="light"
            onPress={() => router.push('/cuenta')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Mi cuenta"
          >
            <Image
              source={TAMBITOO_LOGO}
              style={styles.profileLogo}
              contentFit="cover"
            />
          </AnimatedPressable>
        </View>

        {/* Tarjeta Hero con degradado profundo, brillos glass y métricas en vivo */}
        <Animated.View
          entering={FadeInDown.duration(360).springify().damping(18)}
        >
          <AnimatedPressable
            scaleTo={0.985}
            haptic="light"
            onPress={() => router.push('/deudas')}
          >
            <LinearGradient
              colors={['#2B0F47', '#5D248C', '#8C3AC8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.heroCard}
            >
              {/* Orbes decorativos suaves estilo glass */}
              <View style={styles.orbOne} />
              <View style={styles.orbTwo} />

              <View style={styles.heroTopRow}>
                <View style={styles.livePill}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>RESUMEN EN VIVO</Text>
                </View>

                <View style={styles.heroArrow}>
                  <Ionicons name="arrow-up-outline" size={18} color="#FFFFFF" style={{ transform: [{ rotate: '45deg' }] }} />
                </View>
              </View>

              <Text style={styles.heroLabel}>Total por cobrar</Text>
              <Text style={styles.heroAmount}>
                {moneda(stats.totalPorCobrar)}
              </Text>

              <View style={styles.heroMetricsRow}>
                <View style={styles.heroMetricGlass}>
                  <View style={[styles.metricDot, { backgroundColor: '#34D399' }]} />
                  <View>
                    <Text style={styles.metricLabel}>Cobrado</Text>
                    <Text style={styles.metricValue}>
                      {moneda(stats.totalCobrado)}
                    </Text>
                  </View>
                </View>

                <View style={styles.heroMetricGlass}>
                  <View style={[styles.metricDot, { backgroundColor: '#FFD859' }]} />
                  <View>
                    <Text style={styles.metricLabel}>Catálogo</Text>
                    <Text style={styles.metricValue}>
                      {stats.totalProductos} prod.
                    </Text>
                  </View>
                </View>
              </View>
            </LinearGradient>
          </AnimatedPressable>
        </Animated.View>

        {/* Accesos rápidos (1 toque) */}
        <Animated.View
          entering={FadeInDown.delay(70).duration(340).springify().damping(18)}
          style={styles.quickRow}
        >
          <AnimatedPressable
            style={styles.quickBtn}
            haptic="medium"
            onPress={() => router.push('/asistente')}
          >
            <Image
              source={TAMBITOO_LOGO}
              style={styles.quickLogo}
              contentFit="cover"
            />
            <Text style={styles.quickText}>IA</Text>
          </AnimatedPressable>

          <AnimatedPressable
            style={styles.quickBtn}
            haptic="medium"
            onPress={() => router.push('/deudas')}
          >
            <LinearGradient
              colors={['#F43F5E', '#E11D48']}
              style={styles.quickIcon}
            >
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.quickText}>Compra</Text>
          </AnimatedPressable>

          <AnimatedPressable
            style={styles.quickBtn}
            haptic="medium"
            onPress={() => router.push('/abonos')}
          >
            <LinearGradient
              colors={['#10B981', '#059669']}
              style={styles.quickIcon}
            >
              <Ionicons name="cash-outline" size={19} color="#FFFFFF" />
            </LinearGradient>
            <Text style={styles.quickText}>Abono</Text>
          </AnimatedPressable>
        </Animated.View>

        {/* Título de sección */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Explora tu negocio</Text>
          <Text style={styles.sectionHint}>Toca cualquier tarjeta</Text>
        </View>

        {/* Bento Grid 2 columnas con medallas degradadas y glow */}
        <View style={styles.bentoGrid}>
          {modulos.map((modulo, index) => (
            <Animated.View
              key={modulo.route}
              entering={FadeInDown.delay(110 + index * 45)
                .duration(340)
                .springify()
                .damping(18)}
              style={styles.bentoItem}
            >
              <AnimatedPressable
                style={styles.bentoCard}
                scaleTo={0.96}
                haptic="light"
                onPress={() => router.push(modulo.route as any)}
                accessibilityRole="button"
                accessibilityLabel={`${modulo.title}: ${modulo.subtitle}`}
              >
                <View style={styles.bentoTop}>
                  <LinearGradient
                    colors={modulo.gradient}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={[
                      styles.medallion,
                      { shadowColor: modulo.glowColor },
                    ]}
                  >
                    <View style={styles.medallionRing}>
                      <Ionicons name={modulo.icon} size={25} color="#FFFFFF" />
                    </View>
                  </LinearGradient>

                  <View
                    style={[styles.miniChevron, { backgroundColor: modulo.tintBg }]}
                  >
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={modulo.gradient[1]}
                    />
                  </View>
                </View>

                <Text style={styles.bentoTitle}>{modulo.title}</Text>
                <Text style={styles.bentoSubtitle} numberOfLines={1}>
                  {modulo.subtitle}
                </Text>
              </AnimatedPressable>
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  greeting: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    fontWeight: '600',
  },
  brand: {
    color: IOS_COLORS.textPrimary,
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: 1,
  },
  profileLogo: {
    width: 54,
    height: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(166, 8, 159, 0.2)',
  },
  quickLogo: {
    width: 32,
    height: 32,
    borderRadius: 9,
  },
  heroCard: {
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
    shadowColor: '#4D1E70',
    shadowOpacity: 0.28,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  orbOne: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255, 216, 89, 0.16)',
    top: -70,
    right: -50,
  },
  orbTwo: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    bottom: -60,
    left: -30,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: IOS_RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD859',
  },
  liveText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabel: {
    color: 'rgba(255, 255, 255, 0.82)',
    fontSize: 15,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: -0.8,
    marginTop: 2,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  heroMetricGlass: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  metricDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  metricLabel: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
    fontWeight: '600',
  },
  metricValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    marginTop: 1,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  quickBtn: {
    flex: 1,
    minHeight: 54,
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 10,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  quickIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    color: IOS_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 14,
  },
  sectionTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  sectionHint: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
  },
  bentoItem: {
    width: '48%',
  },
  bentoCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: 24,
    padding: 16,
    minHeight: 152,
    justifyContent: 'space-between',
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.06,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  bentoTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  medallion: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.32,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  medallionRing: {
    width: 48,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChevron: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bentoTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  bentoSubtitle: {
    color: IOS_COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
    marginTop: 3,
  },
});
