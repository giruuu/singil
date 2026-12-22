import { useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  Text,
  TextInput,
  View,
} from "react-native";
import { Icon, Tap } from "./ui";
import { useCommon } from "./styles";
import { useTheme } from "./theme";
export function CustomerFields({
  name,
  setName,
  phone,
  setPhone,
  editing,
  create,
  error,
  practice = false,
}: {
  name: string;
  setName: (v: string) => void;
  phone?: string;
  setPhone?: (v: string) => void;
  editing?: boolean;
  create: () => void;
  error?: string;
  practice?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const focus = useFocus();
  useEffect(() => {
    // Android and web read the live region below instead.
    if (error && Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(error);
  }, [error]);
  return (
    <>
      <Text style={s.label}>Customer name</Text>
      <TextInput
        autoFocus
        style={[
          s.field,
          s.input,
          practice && !name.trim() && focus,
          !!error && s.invalid,
        ]}
        accessibilityLabel="Customer name"
        placeholder="Full name"
        placeholderTextColor={c.muted}
        maxLength={80}
        value={name}
        onChangeText={setName}
      />
      <View accessibilityLiveRegion="polite">
        {!!error && <Text style={s.error}>{error}</Text>}
      </View>
      {!practice && (
        <>
          <Text style={s.label}>Phone number (optional)</Text>
          <TextInput
            style={[s.field, s.input]}
            keyboardType="phone-pad"
            accessibilityLabel="Phone number, optional"
            placeholder="09…"
            placeholderTextColor={c.muted}
            maxLength={30}
            value={phone}
            onChangeText={setPhone}
          />
        </>
      )}
      <Tap
        style={[
          s.button,
          { marginTop: 8 },
          practice && (name.trim() ? focus : s.disabled),
        ]}
        disabled={practice && !name.trim()}
        onPress={create}
      >
        <Text style={s.white}>
          {editing ? "Save changes" : "Save customer"}
        </Text>
      </Tap>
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
  const s = useCommon();
  const c = useTheme().colors;
  const focus = useFocus();
  return (
    <View style={[s.line, { marginVertical: 15 }]}>
      <Tap
        onPress={() => start(1)}
        disabled={practice && pay}
        style={[s.button, s.flex, practice && (pay ? { opacity: 0.4 } : focus)]}
      >
        <Icon name="plus" color={c.onPrimary} />
        <Text style={s.white}>Add utang</Text>
      </Tap>
      {pay && (
        <Tap
          onPress={() => start(-1)}
          style={[
            s.button,
            s.flex,
            { backgroundColor: c.lime },
            practice && focus,
          ]}
        >
          <Icon name="down" color={c.onLime} />
          <Text style={[s.white, { color: c.onLime }]}>Bayad</Text>
        </Tap>
      )}
    </View>
  );
}

/** Outlines the next control to tap in the practice tour. */
export const useFocus = () => ({
  outlineWidth: 3,
  outlineColor: useTheme().colors.focus,
  outlineOffset: 2,
});
export function NewCustomerButton({
  onPress,
  practice = false,
}: {
  onPress: () => void;
  practice?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const focus = useFocus();
  return (
    <Tap
      style={[
        s.link,
        practice && {
          ...focus,
          backgroundColor: c.highlight,
          paddingHorizontal: 14,
          borderRadius: 12,
        },
      ]}
      onPress={onPress}
    >
      <Icon name="addPerson" />
      <Text style={s.green}>New customer</Text>
    </Tap>
  );
}
