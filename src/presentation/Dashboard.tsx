import { LinearGradient } from "expo-linear-gradient";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";
import { peso } from "../domain/money";
import { Icon } from "./ui";

type Props = {
  total: number;
  count: number;
  bayad: number;
  utang: number;
  now: Date;
  masked: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onPay: () => void;
  onAll: () => void;
};

const ink = "#132f2b";
const green = "#006753";
const border = "#e1e6e1";
const waves = Array.from({ length: 18 }, (_, j) => (
  <Path
    key={j}
    d={`M ${j * 5} 130 Q 72 ${120 + j * 2} 107 ${56 + j * 3} T 190 ${4 + j * 4}`}
    fill="none"
    stroke="#bded85"
    opacity={0.38}
  />
));

export default function Dashboard({
  total,
  count,
  bayad,
  utang,
  now,
  masked,
  onToggle,
  onAdd,
  onPay,
  onAll,
}: Props) {
  const { width } = useWindowDimensions();
  const compact = width <= 365;
  const fontSize = Math.min(40, Math.max(32, width / 10));
  const cash = (amount: number) => (masked ? "••••" : peso(amount));
  const balance = cash(total);
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <>
      <View style={[s.line, s.header]}>
        <View style={s.brand}>
          <Icon name="receipt" color="#dbff84" size={22} />
        </View>
        <Text style={s.title}>Singil</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[s.small, s.date]}>
          {date}
        </Text>
      </View>

      <LinearGradient
        colors={["#003a35", "#006452"]}
        locations={[0.1, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.card}
      >
        <Svg pointerEvents="none" width={165} height={120} style={s.waves}>
          {waves}
        </Svg>
        <View style={[s.line, s.top]}>
          <Text style={s.label}>Total to collect</Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={masked ? "Show amounts" : "Hide amounts"}
            onPress={onToggle}
            style={s.toggle}
          >
            <Icon name={masked ? "hidden" : "eye"} color="#daf5e9" size={22} />
          </TouchableOpacity>
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            s.balance,
            { fontSize, lineHeight: Math.round(fontSize * 1.15) },
          ]}
        >
          {masked ? balance : balance.slice(0, -3)}
          {!masked && (
            <Text style={[s.cents, { fontSize: fontSize * 0.68 }]}>
              {balance.slice(-3)}
            </Text>
          )}
        </Text>
        <View style={s.inline}>
          <Icon name="users" size={16} color="#d1eee4" />
          <Text style={[s.small, s.count]}>
            {count} {count === 1 ? "customer" : "customers"} with a balance
          </Text>
        </View>
      </LinearGradient>

      <View style={[s.line, s.actions]}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onAdd}
          style={[s.inline, s.action]}
        >
          <Icon name="plus" color="white" size={22} />
          <Text style={s.button}>Add utang</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onPay}
          style={[s.inline, s.action, s.lime]}
        >
          <Icon name="down" color="#15392d" size={22} />
          <Text style={[s.button, { color: "#15392d" }]}>Bayad</Text>
        </TouchableOpacity>
      </View>

      <View style={[s.line, s.panel, compact && { padding: 12 }]}>
        {(["Bayad", "Utang"] as const).map((label) => {
          const paid = label === "Bayad";
          return (
            <View
              key={label}
              style={[
                s.column,
                !paid && s.divider,
                !paid && compact && { paddingLeft: 10 },
              ]}
            >
              <View style={[s.inline, { gap: 5 }]}>
                <Icon
                  name={paid ? "down" : "up"}
                  size={16}
                  color={paid ? green : "#a14d14"}
                />
                <Text style={[s.small, compact && { fontSize: 12 }]}>
                  {label} today
                </Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  s.amount,
                  paid && { color: green },
                  compact && { fontSize: 16 },
                ]}
              >
                {cash(paid ? bayad : utang)}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={[s.line, s.recent]}>
        <Text accessibilityRole="header" style={s.heading}>
          Recent activity
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onAll}
          style={[s.inline, s.link]}
        >
          <Text style={[s.button, { color: green }]}>View all</Text>
          <Icon name="right" color={green} size={22} />
        </TouchableOpacity>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  line: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 7 },
  header: { minHeight: 44, marginBottom: 15 },
  brand: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#004c40",
    transform: [{ rotate: "-6deg" }],
  },
  title: { color: ink, fontSize: 28, fontWeight: "700", letterSpacing: -1.4 },
  small: { color: "#61736e", fontSize: 13, flexShrink: 1 },
  date: { marginLeft: "auto", marginTop: 4 },
  card: {
    paddingHorizontal: 21,
    paddingTop: 12,
    paddingBottom: 22,
    borderRadius: 24,
    overflow: "hidden",
    boxShadow: "0px 7px 15px #004b3614",
  },
  waves: { position: "absolute", right: -25, bottom: -2 },
  top: { minHeight: 44 },
  label: { color: "white", fontSize: 15, flexShrink: 1 },
  toggle: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  balance: {
    marginTop: 3,
    marginBottom: 16,
    fontWeight: "600",
    color: "white",
    letterSpacing: -1.7,
    fontVariant: ["tabular-nums"],
  },
  cents: { color: "#cbebdc", letterSpacing: -0.8 },
  count: { color: "#d1eee4" },
  actions: { marginVertical: 14 },
  action: {
    flex: 1,
    justifyContent: "center",
    minHeight: 54,
    borderRadius: 16,
    backgroundColor: "#005c4c",
  },
  lime: { backgroundColor: "#d6f783" },
  button: { fontSize: 14, fontWeight: "600", color: "white", flexShrink: 1 },
  panel: {
    padding: 16,
    borderWidth: 1,
    borderColor: border,
    borderRadius: 18,
    backgroundColor: "white",
  },
  column: { flex: 1, minWidth: 0 },
  divider: { borderLeftWidth: 1, borderLeftColor: border, paddingLeft: 16 },
  amount: {
    marginTop: 4,
    fontSize: 19,
    fontWeight: "700",
    color: ink,
    letterSpacing: -0.45,
    fontVariant: ["tabular-nums"],
  },
  recent: { marginTop: 14 },
  heading: {
    color: ink,
    fontWeight: "700",
    fontSize: 18,
    letterSpacing: -0.6,
    flexShrink: 1,
  },
  link: { minHeight: 44 },
});
