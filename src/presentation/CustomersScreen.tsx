import { FlatList, Text, TextInput, View } from "react-native";
import { searchCustomers } from "../domain/customers";
import { peso } from "../domain/money";
import type { Customer } from "../domain/activity";
import { NewCustomerButton } from "./CustomerControls";
import { CustomerIdentity } from "./EntryRow";
import { Icon, ScreenHeader, slice, Tap } from "./ui";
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
      {picking && (
        <ScreenHeader
          title={bayad ? "Record bayad" : "Add utang"}
          onBack={onBack}
        />
      )}
      <View style={s.line}>
        <Text style={picking ? s.heading : s.title}>
          {picking ? "Choose customer" : "Customers"}
        </Text>
        {!picking && add}
      </View>
      <View style={[s.field, s.line]}>
        <Icon name="search" />
        <TextInput
          style={[s.input, s.flex]}
          accessibilityLabel="Search customers"
          placeholder="Search name or last 4 digits"
          placeholderTextColor={c.muted}
          value={query}
          onChangeText={onQuery}
        />
      </View>
      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 20 }}
        data={shown}
        keyExtractor={(p) => String(p.id)}
        ListEmptyComponent={
          <View style={[s.panel, { gap: 12 }]}>
            <Text style={s.hint}>{empty}</Text>
            {suggest && (
              <Tap
                style={[s.button, s.secondary]}
                onPress={() => onNew(typed.slice(0, 80))}
              >
                <Icon name="addPerson" />
                <Text style={s.secondaryText}>Add “{typed}”</Text>
              </Tap>
            )}
          </View>
        }
        ListFooterComponent={picking === "utang" && !suggest ? add : undefined}
        renderItem={({ item, index }) => (
          <Tap
            style={[s.row, slice(s, index, shown.length)]}
            onPress={() => onSelect(item)}
          >
            <CustomerIdentity customer={item} />
            <Text style={s.bold}>
              {item.balance ? (masked ? "••••" : peso(item.balance)) : "Paid"}
            </Text>
            <Icon name="right" size="sm" />
          </Tap>
        )}
      />
    </View>
  );
}
