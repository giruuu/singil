import { useLayoutEffect, useRef } from "react";
import { Animated, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { motionReduced } from "./motion";
import { Icon, Tap } from "./ui";
import { tabs, useCommon } from "./styles";
import { useTheme } from "./theme";

export type Tab = (typeof tabs)[number];
const icons = {
  Home: "home",
  Customers: "users",
  Activity: "history",
  Settings: "settings",
} as const;

/** The four tabs: along the bottom, or down the side as a rail. */
export default function Navigation({
  tab,
  rail,
  onTab,
}: {
  tab: Tab;
  rail: boolean;
  onTab: (tab: Tab) => void;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={rail ? s.rail : [s.nav, { paddingBottom: 10 + bottom }]}
    >
      {tabs.map((label) => {
        const active = label === tab;
        const color = active ? c.onSelected : c.muted;
        return (
          <Tap
            key={label}
            spot={label === "Settings" ? "settings" : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onTab(label)}
            style={[!rail && s.flex, { alignItems: "center", gap: 4 }]}
          >
            <View style={s.pill}>
              <Highlight active={active} />
              <View>
                <Icon
                  name={icons[label]}
                  color={color}
                  fill={active ? 0.35 : 0}
                />
              </View>
            </View>
            <Text style={[s.tabLabel, { color }]}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}

/** The pill behind the open tab. It widens from the middle when chosen. */
function Highlight({ active }: { active: boolean }) {
  const s = useCommon();
  const c = useTheme().colors;
  const value = useRef(new Animated.Value(active ? 1 : 0)).current;
  useLayoutEffect(() => {
    if (motionReduced()) return value.setValue(active ? 1 : 0);
    const animation = Animated.timing(value, {
      toValue: active ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [active, value]);
  const scaleX = value.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });
  return (
    <Animated.View
      style={[
        s.pill,
        {
          position: "absolute",
          backgroundColor: c.selected,
          opacity: value,
          transform: [{ scaleX }],
        },
      ]}
    />
  );
}
