import { useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useLayout } from "./layout";
import Screen from "./Screen";
import { useCommon } from "./styles";
import { Button, Field, TextButton } from "./ui";

/** Adds a customer, or changes one. */
export function CustomerForm({
  name,
  setName,
  phone,
  setPhone,
  editing = false,
  save,
  error,
  onBack,
}: {
  name: string;
  setName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  editing?: boolean;
  save: () => void;
  error?: string;
  onBack: () => void;
}) {
  useEffect(() => {
    // Android and web read the field’s live region instead.
    if (error && Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(error);
  }, [error]);
  return (
    <Screen
      title={editing ? "Edit customer" : "New customer"}
      onBack={onBack}
      footer={
        <Button
          grow
          label={editing ? "Save changes" : "Save customer"}
          onPress={save}
        />
      }
    >
      <Field
        label="Customer name"
        autoFocus
        error={error}
        placeholder="Full name"
        maxLength={80}
        value={name}
        onChangeText={setName}
      />
      <Field
        label="Phone number"
        optional
        keyboardType="phone-pad"
        placeholder="09…"
        maxLength={30}
        value={phone}
        onChangeText={setPhone}
      />
    </Screen>
  );
}

// Keeps each label on one line on narrow phones.
const tight = { paddingHorizontal: 8 };

/** Starts an utang or a bayad, from the green area at the top. */
export function CustomerActions({
  pay,
  start,
  style,
}: {
  pay: boolean;
  start: (mode: 1 | -1) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const s = useCommon();
  const { columns } = useLayout();
  return (
    <View style={[{ flexDirection: "row", gap: 12 }, columns && s.flex, style]}>
      <Button
        label="Add utang"
        icon="plus"
        tone="paper"
        onPress={() => start(1)}
        spot="utang"
        style={[s.flex, tight]}
      />
      {pay && (
        <Button
          label="Bayad"
          icon="down"
          tone="lime"
          onPress={() => start(-1)}
          spot="bayad"
          style={[s.flex, tight]}
        />
      )}
    </View>
  );
}

export function NewCustomerButton({ onPress }: { onPress: () => void }) {
  return (
    <TextButton
      onHero
      label="New customer"
      icon="addPerson"
      spot="newCustomer"
      onPress={onPress}
    />
  );
}
