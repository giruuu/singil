import { CustomerActions } from "./CustomerControls";
import { colors, s as common } from "./styles";
import {
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { peso } from "../domain/money";
import { BalanceCard, Icon, Tap } from "./ui";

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
  /** Set when a backup is due: how the reminder explains it. */
  backup?: { title: string; text: string };
  onBackup: () => void;
};

const { ink, green, line: border } = colors;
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
  backup,
  onBackup,
}: Props) {
  const { width } = useWindowDimensions();
  const compact = width <= 365;
  const cash = (amount: number) => (masked ? "••••" : peso(amount));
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

      <BalanceCard
        label="Total to collect"
        amount={total}
        masked={masked}
        action={
          <Tap
            accessibilityLabel={masked ? "Show amounts" : "Hide amounts"}
            onPress={onToggle}
            style={s.toggle}
          >
            <Icon name={masked ? "hidden" : "eye"} color="#daf5e9" size={22} />
          </Tap>
        }
      >
        <View style={[s.inline, { marginTop: 16 }]}>
          <Icon name="users" size={16} color="#d1eee4" />
          <Text style={[s.small, s.count]}>
            {count} {count === 1 ? "customer" : "customers"} with a balance
          </Text>
        </View>
      </BalanceCard>

      <CustomerActions pay start={(mode) => mode === 1 ? onAdd() : onPay()} />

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

      {backup && (
        <View style={s.reminder}>
          <View style={[s.inline, { alignItems: "flex-start", gap: 10 }]}>
            <Icon name="history" color="#8a3d0b" />
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={common.bold}>
                {backup.title}
              </Text>
              <Text style={s.reminderText}>{backup.text}</Text>
            </View>
          </View>
          <Tap
            onPress={onBackup}
            style={[common.button, common.secondary, { minHeight: 44 }]}
          >
            <Text style={common.secondaryText}>Back up now</Text>
          </Tap>
        </View>
      )}

      <View style={[s.line, s.recent]}>
        <Text accessibilityRole="header" style={s.heading}>
          Recent activity
        </Text>
        <Tap
          onPress={onAll}
          style={[s.inline, s.link]}
        >
          <Text style={[s.button, { color: green }]}>View all</Text>
          <Icon name="right" color={green} size={22} />
        </Tap>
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
  small: { color: colors.muted, fontSize: 13, flexShrink: 1 },
  date: { marginLeft: "auto", marginTop: 4 },
  toggle: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  count: { color: "#d1eee4" },
  button: { fontSize: 14, fontWeight: "600", color: "white", flexShrink: 1 },
  panel: common.panel,
  reminder: {
    marginTop: 15,
    padding: 14,
    gap: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e5b98f",
    backgroundColor: "#fff4e6",
  },
  reminderText: { fontSize: 14, lineHeight: 20, color: "#6b3a17", marginTop: 2 },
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
