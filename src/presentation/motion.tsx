import { useEffect, useRef, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  type StyleProp,
  type ViewStyle,
} from "react-native";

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
