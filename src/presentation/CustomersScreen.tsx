import { FlatList, TextInput, View } from "react-native";
import { searchCustomers } from "../domain/customers";
import { peso } from "../domain/money";
import type { Customer } from "../domain/activity";
import { NewCustomerButton } from "./CustomerControls";
import { CustomerRow } from "./EntryRow";
import Screen, { Inset } from "./Screen";
import { Button, EmptyState, Icon, SectionHeading } from "./ui";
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
  const search = (
    <View style={[s.field, s.inline, { borderColor: c.surface }]}>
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
  );
  const nobody = (
    <Inset>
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
    </Inset>
  );
  return (
    <Screen
      title={picking ? (bayad ? "Record bayad" : "Add utang") : "Customers"}
      onBack={picking && onBack}
      action={!bayad && <NewCustomerButton onPress={() => onNew()} />}
      pinned={search}
      list={(top) => (
        <FlatList
          style={s.flex}
          contentContainerStyle={{ paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          data={shown}
          keyExtractor={(p) => String(p.id)}
          ListHeaderComponent={top}
          ListEmptyComponent={nobody}
          renderItem={({ item, index }) => (
            <Inset>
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
            </Inset>
          )}
        />
      )}
    >
      {picking && (
        <SectionHeading title="Choose customer" style={{ marginTop: 0 }} />
      )}
    </Screen>
  );
}
