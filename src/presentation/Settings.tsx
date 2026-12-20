import { ScrollView, Text, View, Pressable } from "react-native";
import { Icon } from "./ui";
import { s } from "./styles";
export default function Settings({
  customers,
  transactions,
  push,
  summary,
  intro,
  tour,
}: {
  customers: number;
  transactions: number;
  push: (page: "Security" | "Backup") => void;
  summary: string;
  intro: () => void;
  tour: () => void;
}) {
  return (
    <ScrollView contentContainerStyle={s.body}>
      <Text style={s.title}>Settings</Text>
      <View
        style={{
          backgroundColor: "#003f36",
          padding: 22,
          borderRadius: 22,
          marginVertical: 20,
          gap: 10,
        }}
      >
        <Icon name="receipt" color="#d6f783" size={30} />
        <Text style={[s.title, { color: "white" }]}>Singil</Text>
        <Text style={{ color: "#d1eee4" }}>
          Local ledger · {customers} customers · {transactions} entries
        </Text>
      </View>
      <Text style={s.heading}>Data & privacy</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => push("Backup")}
        style={s.row}
      >
        <View style={s.avatar}>
          <Icon name="history" />
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>Backup & restore</Text>
          <Text style={s.sub}>Export or restore a ledger file</Text>
        </View>
        <Icon name="right" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => push("Security")}
        style={s.row}
      >
        <View style={s.avatar}>
          <Icon name="lock" />
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>Security</Text>
          <Text style={s.sub}>{summary}</Text>
        </View>
        <Icon name="right" />
      </Pressable>
      <Text style={s.heading}>Help</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => intro()}
        style={s.row}
      >
        <View style={s.avatar}>
          <Icon name="receipt" />
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>Replay introduction</Text>
          <Text style={s.sub}>Learn how balances work</Text>
        </View>
        <Icon name="right" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        onPress={() => tour()}
        style={s.row}
      >
        <View style={s.avatar}>
          <Icon name="users" />
        </View>
        <View style={s.flex}>
          <Text style={s.bold}>Take a guided tour</Text>
          <Text style={s.sub}>Practice adding a customer, utang and bayad</Text>
        </View>
        <Icon name="right" />
      </Pressable>
      <Text style={[s.sub, { marginTop: 22 }]}>
        Stored on this device. Keep a private backup before switching phones or
        uninstalling Singil.
      </Text>
    </ScrollView>
  );
}
