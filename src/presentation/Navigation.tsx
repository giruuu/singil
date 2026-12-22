import { Text, View } from "react-native";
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
  return (
    <View accessibilityRole="tablist" style={rail ? s.rail : s.nav}>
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
            <View style={[s.pill, active && { backgroundColor: c.selected }]}>
              <Icon
                name={icons[label]}
                color={color}
                fill={active ? 0.35 : 0}
              />
            </View>
            <Text style={[s.tabLabel, { color }]}>{label}</Text>
          </Tap>
        );
      })}
    </View>
  );
}
