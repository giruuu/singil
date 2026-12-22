import { CustomerActions, NewCustomerButton } from "./CustomerControls";
import { commonStyles, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { useLayout } from "./layout";
import { EntryRow } from "./EntryRow";
import type { Entry } from "../domain/activity";
import { ScrollView, StyleSheet, Text, View } from "react-native";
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
  recent: Entry[];
  onOpen: (entry: Entry) => void;
  onNew: () => void;
  /** Set when a backup is due: how the reminder explains it. */
  backup?: { title: string; text: string };
  onBackup: () => void;
};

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
  recent,
  onOpen,
  onNew,
  backup,
  onBackup,
}: Props) {
  const s = useStyles();
  const common = useCommon();
  const c = useTheme().colors;
  const { compact, columns } = useLayout();
  const cash = (amount: number) => (masked ? "••••" : peso(amount));
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <ScrollView
      contentContainerStyle={[common.body, columns && common.wideBody]}
    >
      <View style={[s.line, s.header]}>
        <View style={s.brand}>
          <Icon name="receipt" color={c.lime} size={22} />
        </View>
        <Text style={s.title}>Singil</Text>
        <Text adjustsFontSizeToFit numberOfLines={1} style={[s.small, s.date]}>
          {date}
        </Text>
      </View>

      <View style={columns && common.columns}>
        <View style={columns && common.column}>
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
                <Icon
                  name={masked ? "hidden" : "eye"}
                  color={c.heroText}
                  size={22}
                />
              </Tap>
            }
          >
            <View style={[s.inline, { marginTop: 16 }]}>
              <Icon name="users" size={16} color={c.heroText} />
              <Text style={[s.small, s.count]}>
                {count} {count === 1 ? "customer" : "customers"} with a balance
              </Text>
            </View>
          </BalanceCard>

          <CustomerActions
            pay
            start={(mode) => (mode === 1 ? onAdd() : onPay())}
          />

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
                      color={paid ? c.green : c.onWarm}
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
                      paid && { color: c.green },
                      compact && { fontSize: 16 },
                    ]}
                  >
                    {cash(paid ? bayad : utang)}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={columns && common.column}>
          {backup && (
            <View style={[s.reminder, columns && { marginTop: 0 }]}>
              <View style={[s.inline, { alignItems: "flex-start", gap: 10 }]}>
                <Icon name="history" color={c.onWarm} />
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

          <View
            style={[s.line, s.recent, columns && !backup && { marginTop: 0 }]}
          >
            <Text accessibilityRole="header" style={s.heading}>
              Recent activity
            </Text>
            <Tap onPress={onAll} style={[s.inline, s.link]}>
              <Text style={[s.button, { color: c.green }]}>View all</Text>
              <Icon name="right" />
            </Tap>
          </View>
          {recent.map((entry, i) => (
            <EntryRow
              key={entry.id}
              entry={entry}
              index={i}
              count={recent.length}
              masked={masked}
              now={now}
              onOpen={onOpen}
            />
          ))}
          {!recent.length && (
            <View style={common.panel}>
              <Text style={common.hint}>
                No transactions yet. Add a customer to record your first utang.
              </Text>
              <NewCustomerButton onPress={onNew} />
              <Text style={common.sub}>
                Stored on this device only · No cloud backup
              </Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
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
      backgroundColor: c.heroFlat,
      transform: [{ rotate: "-6deg" }],
    },
    title: {
      color: c.ink,
      fontSize: 28,
      fontWeight: "700",
      letterSpacing: -1.4,
    },
    small: { color: c.muted, fontSize: 13, flexShrink: 1 },
    date: { marginLeft: "auto", marginTop: 4 },
    toggle: {
      width: 44,
      height: 44,
      alignItems: "center",
      justifyContent: "center",
    },
    count: { color: c.heroText },
    button: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
    panel: common.panel,
    reminder: {
      marginTop: 15,
      padding: 14,
      gap: 12,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.noticeLine,
      backgroundColor: c.notice,
    },
    reminderText: {
      fontSize: 14,
      lineHeight: 20,
      color: c.noticeText,
      marginTop: 2,
    },
    column: { flex: 1, minWidth: 0 },
    divider: { borderLeftWidth: 1, borderLeftColor: c.line, paddingLeft: 16 },
    amount: {
      marginTop: 4,
      fontSize: 19,
      fontWeight: "700",
      color: c.ink,
      letterSpacing: -0.45,
      fontVariant: ["tabular-nums"],
    },
    recent: { marginTop: 14 },
    heading: {
      color: c.ink,
      fontWeight: "700",
      fontSize: 18,
      letterSpacing: -0.6,
      flexShrink: 1,
    },
    link: { minHeight: 44 },
  });
});
