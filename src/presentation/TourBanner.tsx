import { useEffect } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { themed } from "./theme";

type Props = {
  step: number;
  total: number;
  title: string;
  hint: string;
  onSkip: () => void;
  onFinish?: () => void;
};

export default function TourBanner({
  step,
  total,
  title,
  hint,
  onSkip,
  onFinish,
}: Props) {
  const s = useStyles();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 280;
  const announcement = `Practice tour, step ${step} of ${total}. ${title}. ${hint}`;

  useEffect(() => {
    if (Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(announcement);
    }
  }, [announcement]);

  return (
    <View style={s.banner}>
      <View style={[s.row, stacked && s.stacked]}>
        <View style={s.progress}>
          <Text style={s.label}>
            PRACTICE {step}/{total}
          </Text>
          <View style={s.track}>
            <View style={[s.fill, { width: `${(step / total) * 100}%` }]} />
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onFinish ?? onSkip}
          hitSlop={7}
          style={({ pressed }) => [
            s.button,
            onFinish && s.finish,
            pressed && s.pressed,
          ]}
        >
          <Text style={[s.action, onFinish && s.dark]}>
            {onFinish ? "Finish tour" : "Skip tour"}
          </Text>
        </Pressable>
      </View>
      <View
        accessible
        accessibilityLabel={announcement}
        accessibilityLiveRegion="polite"
      >
        <Text style={s.title}>{title}</Text>
        <Text style={s.hint}>{hint}</Text>
      </View>
    </View>
  );
}

const useStyles = themed((c) =>
  StyleSheet.create({
    banner: {
      width: "100%",
      backgroundColor: c.heroFlat,
      paddingHorizontal: 16,
      paddingTop: 7,
      paddingBottom: 10,
      gap: 3,
    },
    row: { flexDirection: "row", alignItems: "center", gap: 14 },
    stacked: { flexDirection: "column", alignItems: "flex-start", gap: 6 },
    progress: {
      flexGrow: 1,
      alignSelf: "stretch",
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    label: {
      fontSize: 12,
      letterSpacing: 0.7,
      fontWeight: "800",
      color: c.lime,
      fontVariant: ["tabular-nums"],
    },
    track: {
      flex: 1,
      height: 4,
      backgroundColor: "rgba(255,255,255,0.23)",
      borderRadius: 2,
    },
    fill: { height: "100%", backgroundColor: c.lime, borderRadius: 2 },
    button: {
      marginRight: __DEV__ ? 42 : 0,
      minHeight: 32,
      justifyContent: "center",
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderRadius: 18,
      backgroundColor: "rgba(255,255,255,0.13)",
    },
    finish: { backgroundColor: c.lime },
    pressed: { opacity: 0.7 },
    action: { color: "#fff", fontWeight: "700", fontSize: 13 },
    dark: { color: c.onLime },
    title: { fontSize: 17, lineHeight: 21, fontWeight: "700", color: "#fff" },
    hint: { fontSize: 14, lineHeight: 19, color: "#e4f4ec" },
  }),
);
