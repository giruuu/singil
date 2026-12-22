import { commonStyles } from "./styles";
import { themed, useTheme } from "./theme";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Icon } from "./ui";
import { useBackHandler } from "./Security";

type Props = { onExit: () => void; onTour: () => void };

const pages = 2;

export default function Tutorial({ onExit, onTour }: Props) {
  const s = useStyles();
  const c = useTheme().colors;
  const [page, setPage] = useState(0);
  const last = page === pages - 1;

  useBackHandler(() => {
    if (page) setPage(page - 1);
    else onExit();
  });

  return (
    <View style={s.page}>
      <View style={s.row}>
        <View style={s.row}>
          <Icon name="receipt" />
          <Text style={s.brand}>Singil</Text>
        </View>
        {!last && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip introduction"
            hitSlop={8}
            style={({ pressed }) => [
              s.touch,
              { marginRight: __DEV__ ? 44 : 0 },
              pressed && s.pressed,
            ]}
            onPress={onExit}
          >
            <Text style={s.link}>Skip</Text>
          </Pressable>
        )}
      </View>

      <View
        style={s.dots}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`Page ${page + 1} of ${pages}`}
      >
        {Array.from({ length: pages }, (_, i) => (
          <View key={i} style={[s.dot, i === page && s.dotOn]} />
        ))}
      </View>

      <ScrollView
        key={page}
        style={s.scroll}
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
      >
        {page === 0 ? (
          <>
            <Text
              style={s.title}
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
            >
              Your tindahan’s listahan, on your phone
            </Text>
            <Text style={s.copy}>
              Singil keeps track of who owes you and how much. Just two things
              to record:
            </Text>
            <LinearGradient colors={c.hero} style={s.card}>
              <View style={s.row}>
                <Text style={s.caption}>EXAMPLE · ANA REYES</Text>
              </View>
              <Entry
                icon="up"
                label="Utang"
                note="Ana buys on credit"
                amount="+₱100"
              />
              <Entry
                icon="down"
                label="Bayad"
                note="Ana pays you back"
                amount="−₱40"
              />
              <View style={s.rule} />
              <View style={s.row}>
                <Text style={s.light}>Still owes</Text>
                <Text style={s.money} adjustsFontSizeToFit numberOfLines={1}>
                  ₱60.00
                </Text>
              </View>
            </LinearGradient>
          </>
        ) : (
          <>
            <Text
              style={s.title}
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
            >
              Ready when you are
            </Text>
            <Text style={s.copy}>
              Take a quick tour using the real buttons on a practice ledger.
              Nothing you do there touches your records.
            </Text>
            <View style={s.points}>
              <Point icon="users" text="Add a customer" />
              <Point icon="plus" text="Record an utang and a bayad" />
              <Point icon="lock" text="Everything stays on this device" />
            </View>
          </>
        )}
      </ScrollView>

      <View style={s.footer}>
        {last ? (
          <>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [s.primary, pressed && s.pressed]}
              onPress={onTour}
            >
              <Text style={s.button}>Take a guided tour</Text>
              <Icon name="right" color={c.onPrimary} />
            </Pressable>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [s.touch, pressed && s.pressed]}
                onPress={() => setPage(0)}
              >
                <Icon name="back" />
                <Text style={s.link}>Back</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                hitSlop={8}
                style={({ pressed }) => [s.touch, pressed && s.pressed]}
                onPress={onExit}
              >
                <Text style={s.link}>Start using Singil</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [s.primary, pressed && s.pressed]}
            onPress={() => setPage(1)}
          >
            <Text style={s.button}>Continue</Text>
            <Icon name="right" color={c.onPrimary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

function Entry({
  icon,
  label,
  note,
  amount,
}: {
  icon: "up" | "down";
  label: string;
  note: string;
  amount: string;
}) {
  const s = useStyles();
  const c = useTheme().colors;
  return (
    <View
      style={s.row}
      accessible
      accessibilityLabel={`${label}: ${note}, ${amount}`}
    >
      <View style={s.entry}>
        <View style={s.badge}>
          <Icon name={icon} color={c.onLime} size={18} />
        </View>
        <View style={s.shrink}>
          <Text style={s.label}>{label}</Text>
          <Text style={s.note}>{note}</Text>
        </View>
      </View>
      <Text style={s.amount}>{amount}</Text>
    </View>
  );
}

function Point({
  icon,
  text,
}: {
  icon: "users" | "plus" | "lock";
  text: string;
}) {
  const s = useStyles();
  return (
    <View style={s.point}>
      <View style={s.pointIcon}>
        <Icon name={icon} size={20} />
      </View>
      <Text style={s.pointText}>{text}</Text>
    </View>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    page: {
      flex: 1,
      paddingHorizontal: 20,
      paddingVertical: 10,
      maxWidth: 560,
      width: "100%",
      alignSelf: "center",
      gap: 10,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    brand: {
      fontWeight: "800",
      fontSize: 22,
      color: c.ink,
      letterSpacing: -1,
    },
    touch: {
      minHeight: 44,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 4,
    },
    link: { fontSize: 15, fontWeight: "700", color: c.green },
    dots: { flexDirection: "row", gap: 6 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: c.control },
    dotOn: { width: 24, backgroundColor: c.green },
    scroll: { flex: 1 },
    body: { paddingVertical: 12, gap: 14 },
    title: {
      fontSize: 28,
      lineHeight: 33,
      fontWeight: "800",
      color: c.ink,
      letterSpacing: -0.8,
    },
    copy: { fontSize: 16, lineHeight: 23, color: c.ink },
    card: { borderRadius: 22, padding: 18, gap: 14 },
    caption: {
      color: c.lime,
      fontSize: 12,
      letterSpacing: 1.4,
      fontWeight: "700",
    },
    entry: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
    badge: {
      backgroundColor: c.lime,
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: "center",
      justifyContent: "center",
    },
    shrink: { flexShrink: 1 },
    label: { color: c.onPrimary, fontSize: 17, fontWeight: "700" },
    note: { color: c.heroText, fontSize: 14 },
    amount: { color: c.onPrimary, fontSize: 18, fontWeight: "700" },
    rule: { height: 1, backgroundColor: "#478273" },
    light: { color: "#e4f4ec", fontSize: 16 },
    money: {
      color: c.onPrimary,
      fontSize: 28,
      fontWeight: "800",
      flexShrink: 1,
    },
    points: { gap: 10 },
    point: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: c.tint,
      borderRadius: 16,
      padding: 14,
    },
    pointIcon: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: c.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    pointText: {
      fontSize: 16,
      fontWeight: "600",
      color: c.ink,
      flexShrink: 1,
    },
    footer: { gap: 4 },
    primary: common.button,
    pressed: { opacity: 0.6 },
    button: common.white,
  });
});
