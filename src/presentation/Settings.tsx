import { ScrollView, Text, View } from "react-native";
import { Icon, slice, Tap } from "./ui";
import { s } from "./styles";

type Row = {
  icon: "history" | "lock" | "receipt" | "users";
  title: string;
  text: string;
  onPress: () => void;
};
function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <>
      <Text accessibilityRole="header" style={s.heading}>
        {title}
      </Text>
      {rows.map((row, i) => (
        <Tap
          key={row.title}
          onPress={row.onPress}
          style={[s.row, slice(i, rows.length)]}
        >
          <View style={s.avatar}>
            <Icon name={row.icon} />
          </View>
          <View style={s.flex}>
            <Text style={s.bold}>{row.title}</Text>
            <Text style={s.sub}>{row.text}</Text>
          </View>
          <Icon name="right" size={17} />
        </Tap>
      ))}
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
  return (
    <ScrollView contentContainerStyle={s.body}>
      <Text accessibilityRole="header" style={s.title}>
        Settings
      </Text>
      <View
        style={{
          backgroundColor: "#003f36",
          padding: 18,
          borderRadius: 24,
          marginTop: 16,
          marginBottom: 8,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <Icon name="receipt" color="#d6f783" size={30} />
        <View style={s.flex}>
          <Text style={[s.title, { color: "white" }]}>Singil</Text>
          <Text style={{ color: "#d1eee4", fontSize: 13, marginTop: 2 }}>
            Local ledger · {customers} customers · {transactions} entries
          </Text>
        </View>
      </View>
      <Group
        title="Data & privacy"
        rows={[
          {
            icon: "history",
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
            icon: "receipt",
            title: "Replay introduction",
            text: "Learn how balances work",
            onPress: intro,
          },
          {
            icon: "users",
            title: "Take a guided tour",
            text: "Practice adding a customer, utang and bayad",
            onPress: tour,
          },
        ]}
      />
      <Text style={[s.sub, { marginTop: 16, lineHeight: 19 }]}>
        Stored on this device. Keep a private backup before switching phones or
        uninstalling Singil.
      </Text>
    </ScrollView>
  );
}
