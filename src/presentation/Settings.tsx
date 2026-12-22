import { ScrollView, Text, View } from "react-native";
import { themeChoices } from "../domain/appearance";
import { Icon, slice, Tap, Toggle } from "./ui";
import type { IconName } from "./icons";
import { useFeedback } from "./feedback";
import { useCommon } from "./styles";
import { useTheme } from "./theme";
import { useLayout } from "./layout";

type Row = {
  icon: IconName;
  title: string;
  text: string;
  onPress: () => void;
};
function Group({ title, rows }: { title: string; rows: Row[] }) {
  const s = useCommon();
  return (
    <>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {rows.map((row, i) => (
        <Tap
          key={row.title}
          onPress={row.onPress}
          style={[s.row, slice(s, i, rows.length)]}
        >
          <View style={s.avatar}>
            <Icon name={row.icon} />
          </View>
          <View style={s.flex}>
            <Text style={s.bold}>{row.title}</Text>
            <Text style={s.sub}>{row.text}</Text>
          </View>
          <Icon name="right" size="sm" />
        </Tap>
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
      <Text accessibilityRole="header" style={s.heading}>
        Appearance
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Theme"
        style={[s.panel, { flexDirection: "row", gap: 6, padding: 6 }]}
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
                { borderRadius: 13 },
                checked && { backgroundColor: c.selected },
              ]}
            >
              {checked && <Icon name="check" size="sm" color={c.onSelected} />}
              <Text
                style={[s.green, { color: checked ? c.onSelected : c.muted }]}
              >
                {themeNames[option]}
              </Text>
            </Tap>
          );
        })}
      </View>
      <Text style={s.sub}>System follows your phone’s setting.</Text>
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
      <Text accessibilityRole="header" style={s.heading}>
        Sound & vibration
      </Text>
      {channels.map(({ key, title }, i) => (
        <Tap
          key={key}
          accessibilityRole="switch"
          accessibilityLabel={title}
          aria-checked={on[key]}
          onPress={() => toggle(key)}
          style={[s.row, slice(s, i, channels.length)]}
        >
          <View style={s.avatar}>
            <Icon name={key} />
          </View>
          <Text style={[s.bold, s.flex]}>{title}</Text>
          <Toggle on={on[key]} />
        </Tap>
      ))}
      <Text style={s.sub}>When an entry is saved or a PIN is wrong.</Text>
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
    <ScrollView contentContainerStyle={[s.body, columns && s.wideBody]}>
      <Text accessibilityRole="header" style={s.title}>
        Settings
      </Text>
      <View
        style={{
          backgroundColor: c.heroFlat,
          padding: 18,
          borderRadius: 24,
          marginTop: 16,
          marginBottom: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <Icon name="receipt" color={c.lime} size="lg" />
        <View style={s.flex}>
          <Text style={[s.title, { color: c.onPrimary }]}>Singil</Text>
          <Text style={{ color: c.heroText, fontSize: 13, marginTop: 2 }}>
            Local ledger · {customers} customers · {transactions} entries
          </Text>
        </View>
      </View>
      <View style={columns && s.columns}>
        <View style={columns && s.column}>
          <Appearance />
          <FeedbackSettings />
        </View>
        <View style={columns && s.column}>
          <Group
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
                text: "Practice adding a customer, utang and bayad",
                onPress: tour,
              },
            ]}
          />
          <Text style={[s.sub, { marginTop: 16, lineHeight: 19 }]}>
            Stored on this device. Keep a private backup before switching phones
            or uninstalling Singil.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}
