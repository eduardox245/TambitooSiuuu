import React from 'react';
import {
  Platform,
  Pressable,
  PressableProps,
  StyleProp,
  ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

const ReanimatedPressable = Animated.createAnimatedComponent(Pressable);

export type HapticKind = 'none' | 'light' | 'medium' | 'selection';

export type AnimatedPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  haptic?: HapticKind;
};

/**
 * Botón/tarjeta táctil con respuesta suave estilo iOS (Reanimated spring)
 * y vibración háptica opcional.
 */
export function AnimatedPressable({
  style,
  scaleTo = 0.97,
  haptic = 'none',
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  children,
  ...rest
}: AnimatedPressableProps) {
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    scale.set(
      withSpring(scaleTo, {
        damping: 18,
        stiffness: 320,
        mass: 0.6,
      })
    );
    opacity.set(withSpring(0.92, { damping: 20, stiffness: 300 }));
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    scale.set(
      withSpring(1, {
        damping: 16,
        stiffness: 280,
        mass: 0.6,
      })
    );
    opacity.set(withSpring(1, { damping: 20, stiffness: 300 }));
    onPressOut?.(event);
  };

  const handlePress: PressableProps['onPress'] = (event) => {
    if (Platform.OS !== 'web' && haptic !== 'none') {
      if (haptic === 'selection') {
        void Haptics.selectionAsync();
      } else if (haptic === 'medium') {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      } else {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    }
    onPress?.(event);
  };

  return (
    <ReanimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
      style={[style, animatedStyle]}
    >
      {children}
    </ReanimatedPressable>
  );
}
