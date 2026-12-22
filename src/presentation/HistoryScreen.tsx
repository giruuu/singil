import { useMemo } from "react";
import { ScrollView, SectionList, Text, View } from "react-native";
import { byDay, type Customer, type Entry } from "../domain/activity";
import { CustomerActions } from "./CustomerControls";
import { dayLabel } from "./dates";
import { CustomerIdentity, EntryRow } from "./EntryRow";
import { useLayout } from "./layout";
import { useCommon } from "./styles";
import { BalanceCard, Icon, ScreenHeader, Tap } from "./ui";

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
}: ListProps & { onProfile?: boolean; header: React.ReactElement }) {
  const s = useCommon();
  const days = useMemo(() => byDay(entries), [entries]);
  return (
    <SectionList
      style={s.flex}
      contentContainerStyle={s.body}
      stickySectionHeadersEnabled={false}
      sections={days}
      keyExtractor={(e) => String(e.id)}
      renderSectionHeader={({ section }) => (
        <Text
          accessibilityRole="header"
          style={[s.bold, { marginTop: 16, marginBottom: 8 }]}
        >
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
        <View style={[s.panel, { marginTop: 12 }]}>
          <Text style={s.hint}>No transactions yet.</Text>
        </View>
      }
      ListHeaderComponent={header}
    />
  );
}

export function ActivityScreen(props: ListProps) {
  const s = useCommon();
  return <History {...props} header={<Text style={s.title}>Activity</Text>} />;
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
  const summary = (
    <>
      <ScreenHeader title="Customer" onBack={onBack} />
      <View style={[s.row, { borderBottomWidth: 0, paddingTop: 0 }]}>
        <CustomerIdentity customer={customer} fullPhone />
        <Tap style={s.link} onPress={onEdit}>
          <Text style={s.green}>Edit</Text>
        </Tap>
      </View>
      <BalanceCard
        label="Remaining balance"
        amount={customer.balance}
        masked={list.masked}
      />
      <CustomerActions pay={owes} start={onStart} />
      {owes && (
        <Tap style={[s.button, s.secondary]} onPress={onShare}>
          <Icon name="message" />
          <Text style={s.secondaryText}>Share reminder</Text>
        </Tap>
      )}
    </>
  );
  const heading = (
    <Text
      accessibilityRole="header"
      style={[s.heading, { marginTop: columns ? 8 : 20, marginBottom: 0 }]}
    >
      History
    </Text>
  );
  if (!columns)
    return (
      <History
        {...list}
        onProfile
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
      <ScrollView style={s.flex} contentContainerStyle={s.body}>
        {summary}
      </ScrollView>
      <History {...list} onProfile header={heading} />
    </View>
  );
}
