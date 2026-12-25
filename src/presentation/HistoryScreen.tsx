import { useMemo, type ReactElement } from "react";
import { SectionList, Text, View } from "react-native";
import { byDay, type Customer, type Entry } from "../domain/activity";
import { CustomerActions } from "./CustomerControls";
import { dayLabel } from "./dates";
import { CustomerHead, EntryRow } from "./EntryRow";
import { useLayout } from "./layout";
import Screen, { Figure, HeroRow, Inset } from "./Screen";
import { room, Spot, useSpotScroll } from "./spot";
import { useCommon } from "./styles";
import { EmptyState, ListRow, SectionHeading, TextButton } from "./ui";

type ListProps = {
  entries: Entry[];
  now: Date;
  masked: boolean;
  onOpen: (entry: Entry) => void;
};

function History({
  entries,
  now,
  masked,
  onOpen,
  onProfile = false,
  top,
}: ListProps & {
  onProfile?: boolean;
  top: ReactElement;
}) {
  const s = useCommon();
  const days = useMemo(() => byDay(entries), [entries]);
  return (
    <SectionList
      ref={useSpotScroll()}
      style={s.flex}
      contentContainerStyle={{ paddingBottom: 32 }}
      stickySectionHeadersEnabled={false}
      sections={days}
      keyExtractor={(e) => String(e.id)}
      renderSectionHeader={({ section }) => (
        <Inset>
          <Text
            accessibilityRole="header"
            style={[
              s.subheading,
              // Nothing stands above the first day on the Activity tab.
              !onProfile && section === days[0] && { marginTop: 0 },
            ]}
          >
            {dayLabel(section.day, now)}
          </Text>
        </Inset>
      )}
      renderItem={({ item, index, section }) => (
        <Inset>
          <EntryRow
            entry={item}
            index={index}
            count={section.data.length}
            masked={masked}
            onProfile={onProfile}
            onOpen={onOpen}
          />
        </Inset>
      )}
      ListEmptyComponent={
        <Inset>
          <EmptyState
            icon="receipt"
            text={
              onProfile
                ? "No transactions yet."
                : "No transactions yet. Every utang and bayad you record appears here."
            }
          />
        </Inset>
      }
      ListHeaderComponent={top}
    />
  );
}

export function ActivityScreen(props: ListProps) {
  return (
    <Screen title="Activity" list={(top) => <History {...props} top={top} />} />
  );
}

export function ProfileScreen({
  customer,
  onBack,
  onEdit,
  onStart,
  onShare,
  ...list
}: ListProps & {
  customer: Customer;
  onBack: () => void;
  onEdit: () => void;
  onStart: (mode: 1 | -1) => void;
  onShare: () => void;
}) {
  const s = useCommon();
  const { columns } = useLayout();
  const owes = customer.balance > 0;
  return (
    <Screen
      title="Customer"
      onBack={onBack}
      action={<TextButton onHero label="Edit" onPress={onEdit} />}
      hero={
        <View style={{ gap: 16 }}>
          <CustomerHead customer={customer} text={customer.phone} />
          <HeroRow>
            <Spot id="balance" style={[room, columns && s.column]}>
              <Figure
                label="Remaining balance"
                amount={customer.balance}
                masked={list.masked}
              />
            </Spot>
            <CustomerActions
              pay={owes}
              start={onStart}
              style={columns && { flex: 1.4 }}
            />
          </HeroRow>
        </View>
      }
      list={(top) => <History {...list} onProfile top={top} />}
    >
      {owes && (
        <ListRow
          icon="message"
          title="Share reminder"
          text="Send a message with the balance"
          accessibilityLabel="Share reminder"
          onPress={onShare}
        />
      )}
      <SectionHeading
        title="History"
        style={[{ marginBottom: 0 }, !owes && { marginTop: 0 }]}
      />
    </Screen>
  );
}
