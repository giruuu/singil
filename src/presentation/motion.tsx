import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SpotContext } from "./spot";

// Still until the phone says motion is fine.
let reduced = true;
const update = (value: boolean) => {
  reduced = value;
};
AccessibilityInfo.isReduceMotionEnabled()
  .then(update)
  .catch(() => {});
AccessibilityInfo.addEventListener("reduceMotionChanged", update);
export const motionReduced = () => reduced;

/** Fades its content in once, or pops it in with a small bounce. */
export function Appear({
  pop = false,
  style,
  children,
}: {
  pop?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const still = useRef(reduced).current;
  const value = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    const animation = pop
      ? Animated.spring(value, {
          toValue: 1,
          friction: 5,
          tension: 120,
          useNativeDriver: true,
        })
      : Animated.timing(value, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        });
    animation.start();
    return () => animation.stop();
  }, [pop, still, value]);
  return (
    <Animated.View
      style={[
        style,
        pop ? { transform: [{ scale: value }] } : { opacity: value },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/** Lifts its content into place as a screen opens. */
export function Rise({
  style,
  children,
}: {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  // The tour measures controls, so nothing may move under it.
  const touring = !!useContext(SpotContext);
  const still = useRef(reduced || touring).current;
  const value = useRef(new Animated.Value(still ? 1 : 0)).current;
  useEffect(() => {
    if (still) return;
    const animation = Animated.timing(value, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [still, value]);
  const translateY = value.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });
  return (
    <Animated.View
      style={[style, { opacity: value, transform: [{ translateY }] }]}
    >
      {children}
    </Animated.View>
  );
}

/** Counts from one whole number to another, and always ends exactly on it. */
export function useCount(from: number, to: number) {
  const [shown, show] = useState(reduced ? to : from);
  useEffect(() => {
    if (reduced) return show(to);
    let start = 0;
    const tick = (time: number) => {
      start ||= time;
      const t = Math.min(1, (time - start) / 700);
      show(t < 1 ? Math.round(from + (to - from) * (1 - (1 - t) ** 3)) : to);
      if (t < 1) request = requestAnimationFrame(tick);
    };
    let request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [from, to]);
  return shown;
}
