import { StyleSheet, Text, View } from "react-native";
import type { Entry } from "../domain/activity";
import { peso } from "../domain/money";
import { CustomerActions } from "./CustomerControls";
import { EntryRow } from "./EntryRow";
import { plural } from "./format";
import { useLayout } from "./layout";
import Screen, { Figure, HeroRow } from "./Screen";
import { room, Spot, useSpotScroll } from "./spot";
import { commonStyles, radius, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import {
  Button,
  EmptyState,
  Icon,
  Notice,
  SectionHeading,
  Stats,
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
  const { columns } = useLayout();
  const cash = (amount: number) => (masked ? "••••" : peso(amount));
  const date = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
  });

  return (
    <Screen
      wide
      scrollRef={useSpotScroll()}
      title="Singil"
      leading={
        <View style={s.brand}>
          <Icon name="receipt" color={c.onLime} />
        </View>
      }
      action={<Text style={[common.hint, s.soft]}>{date}</Text>}
      hero={
        <HeroRow>
          <Spot id="total" style={[room, columns && common.column]}>
            <Figure
              label="Total to collect"
              amount={total}
              masked={masked}
              side={
                <Tap
                  press
                  accessibilityLabel={masked ? "Show amounts" : "Hide amounts"}
                  onPress={onToggle}
                  style={[common.round, s.toggle]}
                >
                  <Icon name={masked ? "hidden" : "eye"} color={c.onPrimary} />
                </Tap>
              }
            >
              <Text style={[common.hint, s.soft]}>
                {plural(count, "customer")} with a balance
              </Text>
            </Figure>
          </Spot>
          <CustomerActions
            pay
            start={(mode) => (mode === 1 ? onAdd() : onPay())}
          />
        </HeroRow>
      }
    >
      <View style={columns && common.columns}>
        <View style={[{ gap: 16 }, columns && common.column]}>
          <Stats
            items={[
              {
                icon: "down",
                label: "Bayad today",
                value: cash(bayad),
                color: c.green,
                strong: true,
              },
              {
                icon: "up",
                label: "Utang today",
                value: cash(utang),
                color: c.onWarm,
              },
            ]}
          />
          {backup && (
            <Notice warm icon="backup" title={backup.title} text={backup.text}>
              <Button label="Back up now" tone="outlined" onPress={onBackup} />
            </Notice>
          )}
        </View>

        <View style={columns && common.column}>
          <SectionHeading
            title="Recent activity"
            style={columns && { marginTop: 0 }}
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
    </Screen>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    brand: {
      ...commonStyles(c).avatar,
      borderRadius: radius.sm,
      backgroundColor: c.lime,
      transform: [{ rotate: "-6deg" }],
    },
    toggle: {
      backgroundColor: c.glass,
      borderColor: c.glassLine,
      boxShadow: "none",
    },
    soft: { color: c.heroText },
  }),
);
