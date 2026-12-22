import { commonStyles, radius, type, useCommon } from "./styles";
import { themed } from "./theme";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, EntryBadge, HeroCard, Icon, ListRow, TextButton } from "./ui";
import { useBackHandler } from "./Security";

type Props = { onExit: () => void; onTour: () => void };

const pages = 2;
const points = [
  ["addPerson", "Add a customer"],
  ["plus", "Record an utang and a bayad"],
  ["lock", "Everything stays on this device"],
] as const;

export default function Tutorial({ onExit, onTour }: Props) {
  const s = useStyles();
  const common = useCommon();
  const [page, setPage] = useState(0);
  const last = page === pages - 1;

  useBackHandler(() => {
    if (page) setPage(page - 1);
    else onExit();
  });

  return (
    <View style={s.page}>
      <View style={s.row}>
        <View style={common.inline}>
          <Icon name="receipt" />
          <Text style={common.title}>Singil</Text>
        </View>
        {!last && (
          <TextButton
            tonal
            label="Skip"
            accessibilityLabel="Skip introduction"
            hitSlop={8}
            style={{ marginRight: __DEV__ ? 44 : 0 }}
            onPress={onExit}
          />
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
            <Text style={common.copy}>
              Singil keeps track of who owes you and how much. Just two things
              to record:
            </Text>
            <HeroCard style={s.card}>
              <Text style={s.caption}>EXAMPLE · ANA REYES</Text>
              <Entry
                credit
                label="Utang"
                note="Ana buys on credit"
                amount="+₱100"
              />
              <Entry label="Bayad" note="Ana pays you back" amount="−₱40" />
              <View style={s.rule} />
              <View style={s.row}>
                <Text style={[common.copy, s.light]}>Still owes</Text>
                <Text style={s.money} adjustsFontSizeToFit numberOfLines={1}>
                  ₱60.00
                </Text>
              </View>
            </HeroCard>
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
            <Text style={common.copy}>
              Take a quick look around first. The tour points out each button
              using practice data, so your records aren’t touched.
            </Text>
            <View>
              {points.map(([icon, title], i) => (
                <ListRow
                  key={title}
                  icon={icon}
                  title={title}
                  index={i}
                  count={points.length}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <View style={{ gap: 4 }}>
        {last ? (
          <>
            <Button label="Take a guided tour" after="right" onPress={onTour} />
            <View style={s.row}>
              <TextButton
                label="Back"
                icon="back"
                hitSlop={8}
                onPress={() => setPage(0)}
              />
              <TextButton
                label="Start using Singil"
                hitSlop={8}
                onPress={onExit}
              />
            </View>
          </>
        ) : (
          <Button label="Continue" after="right" onPress={() => setPage(1)} />
        )}
      </View>
    </View>
  );
}

function Entry({
  credit = false,
  label,
  note,
  amount,
}: {
  credit?: boolean;
  label: string;
  note: string;
  amount: string;
}) {
  const s = useStyles();
  const common = useCommon();
  return (
    <View
      style={s.row}
      accessible
      accessibilityLabel={`${label}: ${note}, ${amount}`}
    >
      <EntryBadge credit={credit} onHero />
      <View style={common.flex}>
        <Text style={[common.bold, s.light]}>{label}</Text>
        <Text style={[common.hint, s.soft]}>{note}</Text>
      </View>
      <Text style={[common.amount, s.light]}>{amount}</Text>
    </View>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    page: {
      ...common.body,
      flex: 1,
      paddingVertical: 12,
      paddingBottom: 12,
      gap: 12,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    dots: { flexDirection: "row", gap: 6 },
    dot: {
      width: 8,
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: c.control,
    },
    dotOn: { width: 24, backgroundColor: c.green },
    // Edge to edge, so the cards’ shadows aren’t cut off.
    scroll: { flex: 1, marginHorizontal: -20 },
    body: { paddingVertical: 12, paddingHorizontal: 20, gap: 16 },
    title: { ...common.title, fontSize: type.display },
    card: { paddingTop: 20, gap: 16 },
    caption: {
      color: c.lime,
      fontSize: type.caption,
      letterSpacing: 1.4,
      fontWeight: "700",
    },
    rule: { height: 1, backgroundColor: c.glassLine },
    light: { color: c.onPrimary },
    soft: { color: c.heroText },
    money: {
      ...common.amount,
      color: c.onPrimary,
      fontSize: type.display,
      flexShrink: 1,
    },
  });
});
