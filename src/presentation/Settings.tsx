import { Text, View } from "react-native";
import { themeChoices } from "../domain/appearance";
import { Icon, IconCircle, ListRow, SectionHeading, Tap, Toggle } from "./ui";
import type { IconName } from "./icons";
import { useFeedback } from "./feedback";
import { plural } from "./format";
import { radius, type, useCommon } from "./styles";
import { useTheme } from "./theme";
import { useLayout } from "./layout";
import Screen from "./Screen";

type Row = {
  icon: IconName;
  title: string;
  text: string;
  onPress: () => void;
};
function Group({
  title,
  rows,
  first = false,
}: {
  title: string;
  rows: Row[];
  /** Starts a column, so it lines up with the one beside it. */
  first?: boolean;
}) {
  return (
    <>
      <SectionHeading title={title} style={first && { marginTop: 0 }} />
      {rows.map((row, i) => (
        <ListRow key={row.title} {...row} index={i} count={rows.length} />
      ))}
    </>
  );
}

const themeNames = { system: "System", light: "Light", dark: "Dark" };
function Appearance() {
  const s = useCommon();
  const { colors: c, choice, choose } = useTheme();
  return (
    <>
      <SectionHeading title="Appearance" style={{ marginTop: 0 }} />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
        style={[s.panel, { flexDirection: "row", gap: 6, padding: 4 }]}
      >
        {themeChoices.map((option) => {
          const checked = option === choice;
          return (
            <Tap
              key={option}
              accessibilityRole="radio"
              aria-checked={checked}
              onPress={() => choose(option)}
              style={[
                s.flex,
                s.link,
                { borderRadius: radius.md },
                checked && { backgroundColor: c.selected },
              ]}
            >
              {checked && <Icon name="check" size="sm" color={c.onSelected} />}
              <Text
                style={[
                  s.action,
                  {
                    fontSize: type.small,
                    color: checked ? c.onSelected : c.muted,
                  },
                ]}
              >
                {themeNames[option]}
              </Text>
            </Tap>
          );
        })}
      </View>
      <Text style={[s.hint, { marginTop: 8 }]}>
        System follows your phone’s setting.
      </Text>
    </>
  );
}

const channels = [
  { key: "vibration", title: "Vibration" },
  { key: "sound", title: "Sound" },
] as const;
function FeedbackSettings() {
  const s = useCommon();
  const { on, toggle } = useFeedback();
  return (
    <>
      <SectionHeading title="Sound & vibration" />
      {channels.map(({ key, title }, i) => (
        <ListRow
          key={key}
          icon={key}
          title={title}
          index={i}
          count={channels.length}
          chevron={false}
          trailing={<Toggle on={on[key]} />}
          accessibilityRole="switch"
          accessibilityLabel={title}
          aria-checked={on[key]}
          onPress={() => toggle(key)}
        />
      ))}
      <Text style={[s.hint, { marginTop: 8 }]}>
        When an entry is saved or a PIN is wrong.
      </Text>
    </>
  );
}

export default function Settings({
  customers,
  transactions,
  push,
  summary,
  backup,
  intro,
  tour,
}: {
  customers: number;
  transactions: number;
  push: (page: "Security" | "Backup") => void;
  summary: string;
  backup: string;
  intro: () => void;
  tour: () => void;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const { columns } = useLayout();
  return (
    <Screen
      wide
      title="Settings"
      hero={
        <View style={[s.inline, { gap: 12 }]}>
          <IconCircle name="receipt" tone="lime" />
          <View style={s.flex}>
            <Text style={[s.heading, { color: c.onPrimary }]}>
              Local ledger
            </Text>
            <Text style={[s.hint, { color: c.heroText }]}>
              {plural(customers, "customer")} ·{" "}
              {plural(transactions, "entry", "entries")}
            </Text>
          </View>
        </View>
      }
    >
      <View style={columns && s.columns}>
        <View style={columns && s.column}>
          <Appearance />
          <FeedbackSettings />
        </View>
        <View style={columns && s.column}>
          <Group
            first={columns}
            title="Data & privacy"
            rows={[
              {
                icon: "backup",
                title: "Backup & restore",
                text: backup,
                onPress: () => push("Backup"),
              },
              {
                icon: "lock",
                title: "Security",
                text: summary,
                onPress: () => push("Security"),
              },
            ]}
          />
          <Group
            title="Help"
            rows={[
              {
                icon: "book",
                title: "Replay introduction",
                text: "Learn how balances work",
                onPress: intro,
              },
              {
                icon: "tour",
                title: "Take a guided tour",
                text: "See what each button does",
                onPress: tour,
              },
            ]}
          />
          <Text style={[s.hint, { marginTop: 16 }]}>
            Stored on this device. Keep a private backup before switching phones
            or uninstalling Singil.
          </Text>
        </View>
      </View>
    </Screen>
  );
}
