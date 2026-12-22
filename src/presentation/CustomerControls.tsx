import { useEffect } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import { Button, Field, TextButton } from "./ui";
import { useCommon } from "./styles";
export function CustomerFields({
  name,
  setName,
  phone,
  setPhone,
  editing,
  create,
  error,
}: {
  name: string;
  setName: (v: string) => void;
  phone: string;
  setPhone: (v: string) => void;
  editing?: boolean;
  create: () => void;
  error?: string;
}) {
  useEffect(() => {
    // Android and web read the field’s live region instead.
    if (error && Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(error);
  }, [error]);
  return (
    <>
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
      <Button
        label={editing ? "Save changes" : "Save customer"}
        onPress={create}
      />
    </>
  );
}
export function CustomerActions({
  pay,
  start,
}: {
  pay: boolean;
  start: (mode: 1 | -1) => void;
}) {
  const s = useCommon();
  return (
    <View style={[s.line, { marginVertical: 16 }]}>
      <Button
        label="Add utang"
        icon="plus"
        onPress={() => start(1)}
        spot="utang"
        style={s.flex}
      />
      {pay && (
        <Button
          label="Bayad"
          icon="down"
          tone="lime"
          onPress={() => start(-1)}
          spot="bayad"
          style={s.flex}
        />
      )}
    </View>
  );
}

export function NewCustomerButton({ onPress }: { onPress: () => void }) {
  return (
    <TextButton
      tonal
      label="New customer"
      icon="addPerson"
      spot="newCustomer"
      onPress={onPress}
    />
  );
}
