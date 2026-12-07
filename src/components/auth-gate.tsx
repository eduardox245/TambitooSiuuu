import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Crypto from 'expo-crypto';
import * as Haptics from 'expo-haptics';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AnimatedPressable } from '@/components/animated-pressable';
import { supabase } from '@/lib/supabase';

type Mode = 'loading' | 'login' | 'setup' | 'unlock' | 'app';

// Evita que AuthGate bloquee la app mientras se muestra un diálogo del sistema
// (permiso de micrófono, cámara o selector de galería).
let bloqueoPausadoPorSistema = false;
export function pausarBloqueoPorSistema(pausar: boolean) {
  bloqueoPausadoPorSistema = pausar;
}

const TAMBITOO_LOGO = require('../../assets/images/icon.png');
const AMARILLO = '#FEE200';

const KEYPAD_ITEMS: { value: string; letters?: string }[] = [
  { value: '1', letters: '' },
  { value: '2', letters: 'ABC' },
  { value: '3', letters: 'DEF' },
  { value: '4', letters: 'GHI' },
  { value: '5', letters: 'JKL' },
  { value: '6', letters: 'MNO' },
  { value: '7', letters: 'PQRS' },
  { value: '8', letters: 'TUV' },
  { value: '9', letters: 'WXYZ' },
  { value: 'biometric' },
  { value: '0', letters: '+' },
  { value: 'delete' },
];

function PinDot({ filled }: { filled: boolean }) {
  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(filled ? 1.18 : 1, { damping: 14, stiffness: 280 }) }],
  }));

  return (
    <Animated.View
      style={[
        styles.dot,
        filled && styles.dotFilled,
        animStyle,
      ]}
    />
  );
}

export default function AuthGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mode, setMode] = useState<Mode>('loading');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [confirmingPin, setConfirmingPin] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  const userId = useRef('');
  const modeRef = useRef<Mode>('loading');
  const biometricAttempted = useRef(false);
  const appState = useRef(AppState.currentState);
  const backgroundAt = useRef<number | null>(null);

  const shakeX = useSharedValue(0);
  const dotsShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shakeX.value }],
  }));

  const triggerShake = () => {
    shakeX.set(
      withSequence(
        withTiming(-12, { duration: 55 }),
        withTiming(12, { duration: 55 }),
        withTiming(-9, { duration: 55 }),
        withTiming(9, { duration: 55 }),
        withTiming(-4, { duration: 45 }),
        withTiming(0, { duration: 45 })
      )
    );
  };

  const changeMode = (newMode: Mode) => {
    modeRef.current = newMode;
    setMode(newMode);
  };

  const getPinItem = async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      return localStorage.getItem(key);
    }
    return SecureStore.getItemAsync(key);
  };

  const setPinItem = async (key: string, value: string) => {
    if (Platform.OS === 'web') {
      localStorage.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value);
  };

  const hashPin = async (salt: string, value: string) => {
    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      `${salt}:${value}`
    );
  };

  const pinKeys = () => ({
    salt: `tambitoo_pin_salt_${userId.current}`,
    hash: `tambitoo_pin_hash_${userId.current}`,
  });

  const checkPinExists = async () => {
    const keys = pinKeys();
    const savedHash = await getPinItem(keys.hash);
    const savedSalt = await getPinItem(keys.salt);
    return Boolean(savedHash && savedSalt);
  };

  const prepareUser = async (id: string) => {
    userId.current = id;
    const exists = await checkPinExists();

    setPin('');
    setError('');
    setConfirmingPin(false);
    setFirstPin('');

    if (exists) {
      biometricAttempted.current = false;
      changeMode('unlock');
    } else {
      changeMode('setup');
    }
  };

  useEffect(() => {
    let mounted = true;

    const initialize = async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;
        if (!mounted) return;

        if (data.session?.user) {
          await prepareUser(data.session.user.id);
        } else {
          changeMode('login');
        }
      } catch {
        if (mounted) {
          setError('No se pudo comprobar tu sesión. Intenta nuevamente.');
          changeMode('login');
        }
      }
    };

    void initialize();

    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        userId.current = '';
        setPin('');
        setPassword('');
        setError('');
        changeMode('login');
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const solicitarBiometria = async () => {
    if (Platform.OS === 'web') return;
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !enrolled) {
        setBiometricAvailable(false);
        return;
      }

      setBiometricAvailable(true);
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Desbloquear TAMBITOO',
        cancelLabel: 'Usar PIN',
        disableDeviceFallback: true,
      });

      if (result.success) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setPin('');
        changeMode('app');
      }
    } catch {
      // El usuario puede continuar con su PIN.
    }
  };

  useEffect(() => {
    if (mode !== 'unlock' || biometricAttempted.current) return;
    biometricAttempted.current = true;
    void solicitarBiometria();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;

      // Solo registramos salida real a segundo plano ('background'),
      // ignorando 'inactive' (diálogos de permisos de Android/iOS o centro de control).
      if (nextState === 'background' && modeRef.current === 'app') {
        if (!bloqueoPausadoPorSistema) {
          backgroundAt.current = Date.now();
        }
      }

      if (
        previousState === 'background' &&
        nextState === 'active' &&
        modeRef.current === 'app'
      ) {
        const salioEn = backgroundAt.current;
        backgroundAt.current = null;

        // Bloquear solo si estuvo fuera de la app más de 10 segundos y no había un diálogo del sistema.
        if (
          !bloqueoPausadoPorSistema &&
          salioEn !== null &&
          Date.now() - salioEn > 10000
        ) {
          setPin('');
          biometricAttempted.current = false;
          changeMode('unlock');
        }
      }

      appState.current = nextState;
    });

    return () => subscription.remove();
  }, []);

  const iniciarSesion = async () => {
    if (!email.trim() || !password) {
      setError('Ingresa tu correo y contraseña.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const { data, error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (loginError) throw loginError;
      if (data.user) {
        await prepareUser(data.user.id);
      }
    } catch (e: any) {
      setError(e?.message || 'No se pudo iniciar sesión.');
    } finally {
      setBusy(false);
    }
  };

  const guardarPin = async (value: string) => {
    const saltBytes = Crypto.getRandomBytes(16);
    const salt = Array.from(saltBytes)
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
    const hash = await hashPin(salt, value);
    const keys = pinKeys();
    await setPinItem(keys.salt, salt);
    await setPinItem(keys.hash, hash);
  };

  const verificarPin = async (value: string) => {
    const keys = pinKeys();
    const salt = await getPinItem(keys.salt);
    const savedHash = await getPinItem(keys.hash);

    if (!salt || !savedHash) {
      setError('No se encontró tu PIN. Inicia sesión nuevamente.');
      return;
    }

    const enteredHash = await hashPin(salt, value);
    if (enteredHash === savedHash) {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      setPin('');
      setError('');
      changeMode('app');
    } else {
      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      }
      triggerShake();
      setPin('');
      setError('PIN incorrecto. Inténtalo nuevamente.');
    }
  };

  const procesarPin = async (value: string) => {
    setError('');

    if (mode === 'setup') {
      if (!confirmingPin) {
        if (Platform.OS !== 'web') {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        }
        setFirstPin(value);
        setPin('');
        setConfirmingPin(true);
        return;
      }

      if (value !== firstPin) {
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        }
        triggerShake();
        setPin('');
        setFirstPin('');
        setConfirmingPin(false);
        setError('Los PIN no coinciden. Intenta nuevamente.');
        return;
      }

      try {
        await guardarPin(value);
        if (Platform.OS !== 'web') {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }
        setPin('');
        changeMode('app');
      } catch {
        setPin('');
        setError('No se pudo guardar tu PIN. Intenta nuevamente.');
      }
      return;
    }

    if (mode === 'unlock') {
      await verificarPin(value);
    }
  };

  const presionarNumero = (number: string) => {
    if (busy || pin.length >= 6) return;

    const nextPin = pin + number;
    setPin(nextPin);
    setError('');

    if (nextPin.length === 6) {
      void procesarPin(nextPin);
    }
  };

  const borrarNumero = () => {
    if (pin.length === 0) return;
    setPin((current) => current.slice(0, -1));
    setError('');
  };

  if (mode === 'loading') {
    return (
      <LinearGradient
        colors={['#1A082E', '#3D1363', '#601E91']}
        style={styles.gradientBg}
      >
        <StatusBar style="light" />
        <SafeAreaView style={styles.loading}>
          <Image source={TAMBITOO_LOGO} style={styles.loadingLogo} contentFit="cover" />
          <ActivityIndicator size="large" color={AMARILLO} style={{ marginTop: 22 }} />
          <Text style={styles.loadingText}>Preparando TAMBITOO...</Text>
        </SafeAreaView>
      </LinearGradient>
    );
  }

  if (mode === 'app') {
    return <>{children}</>;
  }

  const isPinScreen = mode === 'setup' || mode === 'unlock';

  return (
    <LinearGradient
      colors={['#19072C', '#3A125E', '#5D1E8E']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={styles.gradientBg}
    >
      <StatusBar style="light" />

      {/* Halos ambientales suaves */}
      <View style={styles.orbTop} />
      <View style={styles.orbBottom} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={styles.content}>
            <Animated.View
              entering={FadeInDown.duration(340).springify().damping(18)}
              style={styles.logoWrap}
            >
              <Image
                source={TAMBITOO_LOGO}
                style={styles.logoImage}
                contentFit="cover"
              />
            </Animated.View>

            {!isPinScreen ? (
              <Animated.View
                entering={FadeInDown.delay(70).duration(340).springify().damping(18)}
                style={styles.loginCard}
              >
                <Text style={styles.title}>Bienvenido</Text>
                <Text style={styles.subtitle}>
                  Ingresa a tu cuenta para abrir tu bodega
                </Text>

                <Text style={styles.label}>Correo electrónico</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="tucorreo@ejemplo.com"
                  placeholderTextColor="rgba(255,255,255,0.45)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.label}>Contraseña</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Ingresa tu contraseña"
                  placeholderTextColor="rgba(255,255,255,0.45)"
                  secureTextEntry
                  autoCapitalize="none"
                />

                {!!error && <Text style={styles.error}>{error}</Text>}

                <AnimatedPressable
                  style={[styles.loginButton, busy && styles.disabled]}
                  haptic="medium"
                  onPress={iniciarSesion}
                  disabled={busy}
                >
                  {busy ? (
                    <ActivityIndicator color="#2B0F47" />
                  ) : (
                    <Text style={styles.loginButtonText}>Iniciar sesión</Text>
                  )}
                </AnimatedPressable>
              </Animated.View>
            ) : (
              <View style={styles.pinContainer}>
                <Text style={styles.title}>
                  {mode === 'setup'
                    ? confirmingPin
                      ? 'Confirma tu PIN'
                      : 'Crea tu PIN'
                    : 'Ingresa tu PIN'}
                </Text>

                <Text style={styles.subtitle}>
                  {mode === 'setup'
                    ? confirmingPin
                      ? 'Vuelve a ingresar los 6 dígitos'
                      : 'Elige 6 dígitos para proteger tu negocio'
                    : 'Protegido con seguridad biométrica'}
                </Text>

                {/* 6 puntos animados con sacudida estilo iPhone al fallar */}
                <Animated.View style={[styles.dots, dotsShakeStyle]}>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <PinDot key={index} filled={index < pin.length} />
                  ))}
                </Animated.View>

                <View style={styles.errorSlot}>
                  {!!error && <Text style={styles.error}>{error}</Text>}
                </View>

                {/* Teclado circular frosted-glass estilo iOS */}
                <View style={styles.keypad}>
                  {KEYPAD_ITEMS.map((item) => {
                    if (item.value === 'biometric') {
                      const mostrarBio = mode === 'unlock' && biometricAvailable;
                      return (
                        <View key="bio" style={styles.keyCell}>
                          {mostrarBio ? (
                            <AnimatedPressable
                              style={styles.actionKey}
                              scaleTo={0.9}
                              haptic="light"
                              onPress={() => void solicitarBiometria()}
                              accessibilityRole="button"
                              accessibilityLabel="Desbloquear con Face ID o huella"
                            >
                              <Ionicons
                                name="scan-outline"
                                size={28}
                                color={AMARILLO}
                              />
                            </AnimatedPressable>
                          ) : (
                            <View style={styles.emptyKey} />
                          )}
                        </View>
                      );
                    }

                    if (item.value === 'delete') {
                      return (
                        <View key="del" style={styles.keyCell}>
                          <AnimatedPressable
                            style={styles.actionKey}
                            scaleTo={0.9}
                            haptic="light"
                            onPress={borrarNumero}
                            disabled={pin.length === 0}
                            accessibilityRole="button"
                            accessibilityLabel="Borrar dígito"
                          >
                            <Ionicons
                              name="backspace-outline"
                              size={28}
                              color={
                                pin.length > 0
                                  ? '#FFFFFF'
                                  : 'rgba(255,255,255,0.3)'
                              }
                            />
                          </AnimatedPressable>
                        </View>
                      );
                    }

                    return (
                      <View key={item.value} style={styles.keyCell}>
                        <AnimatedPressable
                          style={styles.keyCircle}
                          scaleTo={0.9}
                          haptic="light"
                          onPress={() => presionarNumero(item.value)}
                          accessibilityRole="button"
                          accessibilityLabel={`Número ${item.value}`}
                        >
                          <Text style={styles.keyNumber}>{item.value}</Text>
                          {!!item.letters && (
                            <Text style={styles.keyLetters}>{item.letters}</Text>
                          )}
                        </AnimatedPressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          <View style={styles.footer}>
            <Ionicons
              name="lock-closed"
              size={13}
              color="rgba(255,255,255,0.45)"
            />
            <Text style={styles.footerText}>TAMBITOO · Acceso protegido</Text>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  gradientBg: {
    flex: 1,
    overflow: 'hidden',
  },
  safeArea: {
    flex: 1,
  },
  orbTop: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(254, 226, 0, 0.10)',
    top: -90,
    right: -80,
  },
  orbBottom: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(166, 8, 159, 0.22)',
    bottom: -110,
    left: -90,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingLogo: {
    width: 96,
    height: 96,
    borderRadius: 28,
  },
  loadingText: {
    marginTop: 14,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  logoWrap: {
    marginBottom: 20,
    shadowColor: AMARILLO,
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  logoImage: {
    width: 80,
    height: 80,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  pinContainer: {
    width: '100%',
    alignItems: 'center',
  },
  title: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
    marginTop: 6,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    marginTop: 26,
    marginBottom: 12,
  },
  dot: {
    width: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dotFilled: {
    backgroundColor: AMARILLO,
    borderColor: AMARILLO,
    shadowColor: AMARILLO,
    shadowOpacity: 0.7,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
  },
  errorSlot: {
    minHeight: 26,
    justifyContent: 'center',
    marginBottom: 14,
  },
  error: {
    color: '#FF8A9A',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  keypad: {
    width: '100%',
    maxWidth: 294,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  keyCell: {
    width: '33.33%',
    alignItems: 'center',
    marginVertical: 8,
  },
  keyCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionKey: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyKey: {
    width: 76,
    height: 76,
  },
  keyNumber: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '500',
    lineHeight: 34,
  },
  keyLetters: {
    color: 'rgba(255, 255, 255, 0.58)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginTop: 1,
  },
  loginCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 26,
    padding: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  label: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 16,
    marginBottom: 8,
  },
  input: {
    height: 52,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 14,
    paddingHorizontal: 16,
    color: '#FFFFFF',
    fontSize: 16,
  },
  loginButton: {
    height: 54,
    backgroundColor: AMARILLO,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 22,
  },
  loginButtonText: {
    color: '#2B0F47',
    fontSize: 17,
    fontWeight: '900',
  },
  disabled: {
    opacity: 0.65,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 14,
  },
  footerText: {
    color: 'rgba(255, 255, 255, 0.52)',
    fontSize: 13,
    fontWeight: '600',
  },
});
