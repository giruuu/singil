import { useMemo } from "react";
import { ScrollView, SectionList, Text, View } from "react-native";
import { byDay, type Customer, type Entry } from "../domain/activity";
import { CustomerActions } from "./CustomerControls";
import { dayLabel } from "./dates";
import { CustomerRow, EntryRow } from "./EntryRow";
import { useLayout } from "./layout";
import { Spot, useSpotScroll } from "./spot";
import { useCommon } from "./styles";
import {
  BalanceCard,
  Button,
  EmptyState,
  ScreenHeader,
  SectionHeading,
  TextButton,
} from "./ui";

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
  header,
  scrollRef,
}: ListProps & {
  onProfile?: boolean;
  header: React.ReactElement;
  scrollRef?: ReturnType<typeof useSpotScroll>;
}) {
  const s = useCommon();
  const days = useMemo(() => byDay(entries), [entries]);
  return (
    <SectionList
      ref={scrollRef}
      style={s.flex}
      contentContainerStyle={s.body}
      stickySectionHeadersEnabled={false}
      sections={days}
      keyExtractor={(e) => String(e.id)}
      renderSectionHeader={({ section }) => (
        <Text accessibilityRole="header" style={s.subheading}>
          {dayLabel(section.day, now)}
        </Text>
      )}
      renderItem={({ item, index, section }) => (
        <EntryRow
          entry={item}
          index={index}
          count={section.data.length}
          masked={masked}
          onProfile={onProfile}
          onOpen={onOpen}
        />
      )}
      ListEmptyComponent={
        <EmptyState
          icon="receipt"
          text={
            onProfile
              ? "No transactions yet."
              : "No transactions yet. Every utang and bayad you record appears here."
          }
        />
      }
      ListHeaderComponent={header}
    />
  );
}

export function ActivityScreen(props: ListProps) {
  return (
    <History
      {...props}
      header={
        <View style={{ marginBottom: -12 }}>
          <ScreenHeader title="Activity" />
        </View>
      }
    />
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
  const scroll = useSpotScroll();
  const { columns } = useLayout();
  const owes = customer.balance > 0;
  const summary = (
    <>
      <ScreenHeader
        title="Customer"
        onBack={onBack}
        action={<TextButton tonal label="Edit" onPress={onEdit} />}
      />
      <CustomerRow customer={customer} fullPhone style={{ marginBottom: 16 }} />
      <Spot id="balance">
        <BalanceCard
          label="Remaining balance"
          amount={customer.balance}
          masked={list.masked}
        />
      </Spot>
      <CustomerActions pay={owes} start={onStart} />
      {owes && (
        <Button
          label="Share reminder"
          icon="message"
          tone="outlined"
          onPress={onShare}
        />
      )}
    </>
  );
  const heading = (
    <SectionHeading
      title="History"
      style={[{ marginBottom: 0 }, columns && { marginTop: 8 }]}
    />
  );
  if (!columns)
    return (
      <History
        {...list}
        onProfile
        scrollRef={scroll}
        header={
          <>
            {summary}
            {heading}
          </>
        }
      />
    );
  // The balance stays in view while the history scrolls beside it.
  return (
    <View style={[s.flex, { flexDirection: "row" }]}>
      <ScrollView ref={scroll} style={s.flex} contentContainerStyle={s.body}>
        {summary}
      </ScrollView>
      <History {...list} onProfile header={heading} />
    </View>
  );
}
