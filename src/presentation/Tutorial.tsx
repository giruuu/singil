import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Screen from "./Screen";
import { useBackHandler } from "./Security";
import { commonStyles, radius, type, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { Button, Detail, EntryBadge, Icon, ListRow } from "./ui";

type Props = { onExit: () => void; onTour: () => void };

const pages = [
  {
    title: "Your tindahan’s listahan, on your phone",
    text: "Singil keeps track of who owes you and how much. Just two things to record:",
  },
  {
    title: "Ready when you are",
    text: "Take a quick look around first. The tour points out each button using practice data, so your records aren’t touched.",
  },
];
const points = [
  ["addPerson", "Add a customer"],
  ["plus", "Record an utang and a bayad"],
  ["lock", "Everything stays on this device"],
] as const;

export default function Tutorial({ onExit, onTour }: Props) {
  const s = useStyles();
  const common = useCommon();
  const c = useTheme().colors;
  const [page, setPage] = useState(0);
  const last = page === pages.length - 1;

  useBackHandler(() => {
    if (page) setPage(page - 1);
    else onExit();
  });

  return (
    <Screen
      key={page}
      title="Singil"
      onBack={last ? () => setPage(0) : undefined}
      leading={
        <View style={s.brand}>
          <Icon name="receipt" color={c.onLime} />
        </View>
      }
      action={
        <View
          style={common.inline}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`Page ${page + 1} of ${pages.length}`}
        >
          {pages.map((_, i) => (
            <View key={i} style={[s.dot, i === page && s.dotOn]} />
          ))}
        </View>
      }
      hero={
        <View style={{ gap: 8, paddingTop: 8 }}>
          <Text
            style={s.title}
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
          >
            {pages[page].title}
          </Text>
          <Text style={[common.copy, { color: c.heroText }]}>
            {pages[page].text}
          </Text>
        </View>
      }
      // Both pages keep their buttons in the same two places.
      footer={
        last ? (
          <>
            <Button
              grow
              label="Take a guided tour"
              after="right"
              onPress={onTour}
            />
            <Button
              grow
              label="Start using Singil"
              tone="outlined"
              onPress={onExit}
            />
          </>
        ) : (
          <>
            <Button
              grow
              label="Continue"
              after="right"
              onPress={() => setPage(1)}
            />
            <Button
              grow
              label="Skip"
              accessibilityLabel="Skip introduction"
              tone="outlined"
              onPress={onExit}
            />
          </>
        )
      }
    >
      {last ? (
        points.map(([icon, title], i) => (
          <ListRow
            key={title}
            icon={icon}
            title={title}
            index={i}
            count={points.length}
          />
        ))
      ) : (
        <>
          <Text style={s.caption}>EXAMPLE · ANA REYES</Text>
          <ListRow
            count={3}
            leading={<EntryBadge credit />}
            title="Utang"
            text="Ana buys on credit"
            trailing={<Text style={common.amount}>+₱100</Text>}
          />
          <ListRow
            index={1}
            count={3}
            leading={<EntryBadge credit={false} />}
            title="Bayad"
            text="Ana pays you back"
            trailing={
              <Text style={[common.amount, { color: c.green }]}>−₱40</Text>
            }
          />
          <View
            style={[common.slice, common.sliceLast, { paddingVertical: 4 }]}
          >
            <View style={common.flex}>
              <Detail first strong label="Still owes" value="₱60.00" />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    // As wide as Back, which takes its place on the next page.
    brand: {
      ...common.round,
      borderWidth: 0,
      borderRadius: radius.sm,
      backgroundColor: c.lime,
      boxShadow: "none",
    },
    dot: {
      width: 8,
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: c.heroText,
      opacity: 0.6,
    },
    dotOn: { width: 24, backgroundColor: c.lime, opacity: 1 },
    title: {
      ...common.title,
      fontSize: type.display,
      lineHeight: 34,
      color: c.onPrimary,
    },
    caption: {
      color: c.muted,
      fontSize: type.caption,
      letterSpacing: 1.4,
      fontWeight: "700",
      marginBottom: 8,
    },
  });
});
