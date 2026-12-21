import { Pressable, Text, TextInput, View } from "react-native";
import { Icon } from "./ui";
import { s } from "./styles";
export function CustomerFields({
  name,
  setName,
  phone,
  setPhone,
  editing,
  create,
  practice = false,
}: {
  name: string;
  setName: (v: string) => void;
  phone?: string;
  setPhone?: (v: string) => void;
  editing?: boolean;
  create: () => void;
  practice?: boolean;
}) {
  return (
    <>
      <Text style={s.label}>Customer name</Text>
      <TextInput
        autoFocus
        style={[s.field, s.input, practice && !name.trim() && focus]}
        placeholder="Full name"
        maxLength={80}
        value={name}
        onChangeText={setName}
      />
      {!practice && (
        <>
          <Text style={s.label}>Phone number (optional)</Text>
          <TextInput
            style={[s.field, s.input]}
            keyboardType="phone-pad"
            placeholder="09…"
            maxLength={30}
            value={phone}
            onChangeText={setPhone}
          />
        </>
      )}
      <Pressable
        accessibilityRole="button"
        style={[s.button, practice && !!name.trim() && focus]}
        disabled={practice && !name.trim()}
        onPress={create}
      >
        <Text style={s.white}>
          {editing ? "Save changes" : "Save customer"}
        </Text>
      </Pressable>
    </>
  );
}
export function CustomerActions({
  pay,
  start,
  practice = false,
}: {
  pay: boolean;
  start: (mode: 1 | -1) => void;
  practice?: boolean;
}) {
  return (
    <View style={[s.line, { marginVertical: 15 }]}>
      <Pressable
        accessibilityRole="button"
        onPress={() => start(1)}
        disabled={practice && pay}
        style={[s.button, s.flex, practice && (pay ? { opacity: 0.4 } : focus)]}
      >
        <Icon name="plus" color="white" />
        <Text style={s.white}>Add utang</Text>
      </Pressable>
      {pay && (
        <Pressable
          accessibilityRole="button"
          onPress={() => start(-1)}
          style={[
            s.button,
            s.flex,
            { backgroundColor: "#d6f783" },
            practice && focus,
          ]}
        >
          <Icon name="down" />
          <Text style={[s.white, { color: "#132f2b" }]}>Bayad</Text>
        </Pressable>
      )}
    </View>
  );
}

export const focus = {
  outlineWidth: 3,
  outlineColor: "#88bd36",
  outlineOffset: 2,
};
export function NewCustomerButton({
  onPress,
  practice = false,
}: {
  onPress: () => void;
  practice?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      style={[
        s.link,
        practice && {
          ...focus,
          backgroundColor: "#e9fac9",
          paddingHorizontal: 14,
          borderRadius: 12,
        },
      ]}
      onPress={onPress}
    >
      <Icon name="plus" />
      <Text style={s.green}>New customer</Text>
    </Pressable>
  );
}
