import { CustomerActions } from "./CustomerControls";
import { commonStyles, radius, type, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { Spot, useSpotScroll } from "./spot";
import { useLayout } from "./layout";
import { EntryRow } from "./EntryRow";
import { plural } from "./format";
import type { Entry } from "../domain/activity";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { peso } from "../domain/money";
import {
  BalanceCard,
  Button,
  EmptyState,
  Icon,
  Notice,
  ScreenHeader,
  SectionHeading,
  Tap,
  TextButton,
} from "./ui";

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
      ref={useSpotScroll()}
      contentContainerStyle={[common.body, columns && common.wideBody]}
    >
      <ScreenHeader
        title="Singil"
        leading={
          <View style={s.brand}>
            <Icon name="receipt" color={c.lime} />
          </View>
        }
        action={<Text style={common.hint}>{date}</Text>}
      />

      <View style={columns && common.columns}>
        <View style={columns && common.column}>
          <Spot id="total">
            <BalanceCard
              label="Total to collect"
              amount={total}
              masked={masked}
              action={
                <Tap
                  accessibilityLabel={masked ? "Show amounts" : "Hide amounts"}
                  onPress={onToggle}
                  style={[common.round, s.toggle]}
                >
                  <Icon name={masked ? "hidden" : "eye"} color={c.heroText} />
                </Tap>
              }
            >
              <View style={[common.inline, { marginTop: 12 }]}>
                <Icon name="users" size="sm" color={c.heroText} />
                <Text style={[common.hint, s.count]}>
                  {plural(count, "customer")} with a balance
                </Text>
              </View>
            </BalanceCard>
          </Spot>

          <CustomerActions
            pay
            start={(mode) => (mode === 1 ? onAdd() : onPay())}
          />

          <View style={[common.panel, s.today, compact && { padding: 12 }]}>
            {(["Bayad", "Utang"] as const).map((label) => {
              const paid = label === "Bayad";
              return (
                <View key={label} style={[common.column, !paid && s.divider]}>
                  <View style={common.inline}>
                    <Icon
                      name={paid ? "down" : "up"}
                      size="sm"
                      color={paid ? c.green : c.onWarm}
                    />
                    <Text style={[common.hint, { flexShrink: 1 }]}>
                      {label} today
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    style={[
                      common.amount,
                      s.amount,
                      paid && { color: c.green },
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
            <Notice
              warm
              icon="backup"
              title={backup.title}
              text={backup.text}
              style={!columns && { marginTop: 16 }}
            >
              <Button label="Back up now" tone="outlined" onPress={onBackup} />
            </Notice>
          )}

          <SectionHeading
            title="Recent activity"
            style={columns && !backup && { marginTop: 0 }}
            action={
              <TextButton label="View all" after="right" onPress={onAll} />
            }
          />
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
            <EmptyState
              icon="receipt"
              text="No transactions yet. Add a customer to record your first utang."
            >
              <Button
                label="New customer"
                icon="addPerson"
                tone="outlined"
                onPress={onNew}
              />
              <Text style={[common.hint, common.center]}>
                Stored on this device only · No cloud backup
              </Text>
            </EmptyState>
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    brand: {
      ...commonStyles(c).avatar,
      borderRadius: radius.sm,
      backgroundColor: c.heroFlat,
      boxShadow: c.shadow.button,
      transform: [{ rotate: "-6deg" }],
    },
    toggle: {
      backgroundColor: c.glass,
      borderColor: c.glassLine,
      boxShadow: "none",
    },
    count: { color: c.heroText, flexShrink: 1 },
    today: { flexDirection: "row", gap: 12 },
    divider: { borderLeftWidth: 1, borderLeftColor: c.line, paddingLeft: 12 },
    amount: { marginTop: 4, fontSize: type.heading },
  }),
);
