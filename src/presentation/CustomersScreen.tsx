import { FlatList, TextInput, View } from "react-native";
import { searchCustomers } from "../domain/customers";
import { peso } from "../domain/money";
import type { Customer } from "../domain/activity";
import { NewCustomerButton } from "./CustomerControls";
import { CustomerRow } from "./EntryRow";
import { Button, EmptyState, Icon, ScreenHeader, SectionHeading } from "./ui";
import { useCommon } from "./styles";
import { useTheme } from "./theme";

export default function CustomersScreen({
  customers,
  query,
  onQuery,
  masked,
  picking,
  onBack,
  onSelect,
  onNew,
}: {
  customers: Customer[];
  query: string;
  onQuery: (query: string) => void;
  masked: boolean;
  /** Choosing who an entry is for, instead of browsing. */
  picking?: "utang" | "bayad";
  onBack: () => void;
  onSelect: (customer: Customer) => void;
  onNew: (name?: string) => void;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const bayad = picking === "bayad";
  const shown = searchCustomers(customers, query, bayad);
  const typed = query.trim();
  // Someone paid up isn’t missing, so Bayad never offers a new customer.
  const suggest = !shown.length && /\p{L}/u.test(typed) && !bayad;
  const empty = typed
    ? bayad
      ? "No matching customers with a balance."
      : "No matching customers."
    : bayad
      ? "No outstanding balances."
      : "Add your first customer to start.";
  const add = <NewCustomerButton onPress={() => onNew()} />;
  return (
    <View style={[s.flex, s.body, { paddingBottom: 0 }]}>
      {picking ? (
        <>
          <ScreenHeader
            title={bayad ? "Record bayad" : "Add utang"}
            onBack={onBack}
          />
          <SectionHeading title="Choose customer" style={{ marginTop: 0 }} />
        </>
      ) : (
        <ScreenHeader title="Customers" action={add} />
      )}
      <View style={[s.field, s.inline]}>
        <Icon name="search" />
        <TextInput
          style={[s.input, s.flex, { minWidth: 0 }]}
          accessibilityLabel="Search customers"
          placeholder="Search name or last 4 digits"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={onQuery}
        />
      </View>
      <FlatList
        // Edge to edge, so the cards’ shadows aren’t cut off.
        style={{ marginHorizontal: -20 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}
        keyboardShouldPersistTaps="handled"
        data={shown}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={
          <EmptyState icon={typed ? "search" : "users"} text={empty}>
            {suggest && (
              <Button
                label={`Add “${typed}”`}
                icon="addPerson"
                tone="outlined"
                onPress={() => onNew(typed.slice(0, 80))}
              />
            )}
          </EmptyState>
        }
        ListFooterComponent={
          picking === "utang" && !suggest ? (
            <View style={{ alignItems: "center", marginTop: 16 }}>{add}</View>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <CustomerRow
            customer={item}
            index={index}
            count={shown.length}
            onPress={() => onSelect(item)}
            quiet={!item.balance}
            trailing={
              item.balance ? (masked ? "••••" : peso(item.balance)) : "Paid"
            }
          />
        )}
      />
    </View>
  );
}
