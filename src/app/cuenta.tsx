import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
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

export default function CuentaScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);

  useEffect(() => {
    let activo = true;
    const cargarCuenta = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (activo) {
          setEmail(data.user?.email ?? 'Usuario de Tambitoo');
        }
      } catch {
        if (activo) {
          setEmail('No se pudo cargar el correo');
        }
      } finally {
        if (activo) setLoading(false);
      }
    };
    void cargarCuenta();
    return () => {
      activo = false;
    };
  }, []);

  const cerrarSesion = async () => {
    const ejecutarCierre = async () => {
      setCerrandoSesion(true);
      try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
      } catch (error: any) {
        Alert.alert(
          'No se pudo cerrar sesión',
          error?.message || 'Inténtalo nuevamente.'
        );
      } finally {
        setCerrandoSesion(false);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const confirmar = window.confirm(
        '¿Estás seguro de que deseas cerrar sesión?'
      );
      if (confirmar) await ejecutarCierre();
      return;
    }

    if (Platform.OS !== 'web') {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }

    Alert.alert(
      'Cerrar sesión',
      '¿Estás seguro de que deseas salir de tu cuenta?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Cerrar sesión',
          style: 'destructive',
          onPress: () => void ejecutarCierre(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <StatusBar style="dark" />

      <IosScreenHeader
        title="Mi cuenta"
        subtitle="Administra tu acceso a Tambitoo"
        rightIcon="person-circle-outline"
      />

      <ScrollView
        style={styles.body}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 16 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileCard}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={44} color={IOS_COLORS.primary} />
          </View>

          <Text style={styles.profileTitle}>Mi perfil</Text>

          {loading ? (
            <ActivityIndicator color={IOS_COLORS.primary} style={{ marginTop: 10 }} />
          ) : (
            <Text style={styles.email}>{email}</Text>
          )}

          <View style={styles.status}>
            <View style={styles.statusDot} />
            <Text style={styles.statusText}>Cuenta conectada</Text>
          </View>
        </View>

        <View style={styles.infoCard}>
          <View style={styles.infoIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={28}
              color={IOS_COLORS.accentDark}
            />
          </View>

          <View style={styles.infoTextWrap}>
            <Text style={styles.infoTitle}>Tu cuenta está protegida</Text>
            <Text style={styles.infoDesc}>
              Tus datos y acceso se guardan de forma segura en tu iPhone.
            </Text>
          </View>
        </View>

        <AnimatedPressable
          style={[styles.logoutButton, cerrandoSesion && styles.disabled]}
          haptic="medium"
          onPress={cerrarSesion}
          disabled={cerrandoSesion}
        >
          {cerrandoSesion ? (
            <ActivityIndicator color={IOS_COLORS.textOnPrimary} />
          ) : (
            <>
              <Ionicons
                name="log-out-outline"
                size={24}
                color={IOS_COLORS.textOnPrimary}
              />
              <Text style={styles.logoutText}>Cerrar sesión</Text>
            </>
          )}
        </AnimatedPressable>

        <Text style={styles.version}>TAMBITOO · Tu negocio, siempre contigo.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  body: {
    flex: 1,
    backgroundColor: IOS_COLORS.background,
  },
  content: {
    padding: 20,
  },
  profileCard: {
    backgroundColor: IOS_COLORS.surface,
    borderRadius: IOS_RADIUS.lg,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: IOS_COLORS.border,
    shadowColor: IOS_COLORS.shadow,
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: IOS_COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  profileTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  email: {
    color: IOS_COLORS.textSecondary,
    fontSize: 17,
    marginTop: 6,
    textAlign: 'center',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.successSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: IOS_RADIUS.full,
    marginTop: 16,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: IOS_COLORS.success,
    marginRight: 8,
  },
  statusText: {
    color: IOS_COLORS.success,
    fontSize: 15,
    fontWeight: '700',
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: IOS_COLORS.accentSoft,
    padding: 18,
    borderRadius: IOS_RADIUS.lg,
    marginTop: 18,
    borderWidth: 1,
    borderColor: '#F3E3A8',
  },
  infoIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: IOS_COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  infoTextWrap: {
    flex: 1,
  },
  infoTitle: {
    color: IOS_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  infoDesc: {
    color: IOS_COLORS.textSecondary,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 4,
  },
  logoutButton: {
    height: IOS_TOUCH.primaryButtonHeight,
    backgroundColor: IOS_COLORS.danger,
    borderRadius: IOS_RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 26,
  },
  logoutText: {
    color: IOS_COLORS.textOnPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.65,
  },
  version: {
    color: IOS_COLORS.textTertiary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 28,
  },
});
