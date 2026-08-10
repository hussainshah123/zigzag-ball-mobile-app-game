/**
 * Press feedback for every tappable surface in the menus.
 *
 * The scale runs on the UI thread through Reanimated, so a button still answers
 * instantly while the JS thread is busy loading a screen. Sound is the only
 * feedback channel — no haptics anywhere in this app.
 */
import React, { useCallback } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { playSfx } from '../audio/sfx';

type Props = {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  /** How far it sinks on press. */
  depth?: number;
  /** Silence the click (e.g. the button plays its own sound). */
  silent?: boolean;
  hitSlop?: number;
};

export function PressScale({
  onPress,
  disabled,
  style,
  children,
  depth = 0.045,
  silent,
  hitSlop = 6,
}: Props) {
  const pressed = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.value * depth }],
    opacity: 1 - pressed.value * 0.12,
  }));

  const onIn = useCallback(() => {
    pressed.value = withTiming(1, { duration: 90 });
  }, [pressed]);

  const onOut = useCallback(() => {
    pressed.value = withSpring(0, { damping: 14, stiffness: 320 });
  }, [pressed]);

  const handle = useCallback(() => {
    if (disabled) return;
    if (!silent) playSfx('click');
    onPress?.();
  }, [disabled, onPress, silent]);

  return (
    // `style` belongs on the Pressable, which is the box the parent lays out.
    // Putting layout on the inner view instead makes `flex: 1` collapse the
    // Pressable to zero height (its only child then has no intrinsic size), and
    // the content spills outside its container.
    <Pressable
      style={style}
      onPressIn={onIn}
      onPressOut={onOut}
      onPress={handle}
      disabled={disabled}
      hitSlop={hitSlop}
    >
      <Animated.View
        style={[styles.inner, animatedStyle, disabled && styles.disabled]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  /** Fills the Pressable so flexed parents size the whole control. */
  inner: { flexGrow: 1, justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
