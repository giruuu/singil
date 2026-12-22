import { Text, View } from "react-native";
import { peso } from "../domain/money";
import type { Customer, Entry } from "../domain/activity";
import { Icon, slice, Tap } from "./ui";
import { useCommon } from "./styles";
import { useTheme } from "./theme";

export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

export function CustomerIdentity({
  customer,
  fullPhone = false,
}: {
  customer: Customer;
  fullPhone?: boolean;
}) {
  const s = useCommon();
  return (
    <>
      <View style={s.avatar}>
        <Text style={s.green}>{initials(customer.name)}</Text>
      </View>
      <View style={s.flex}>
        <Text style={s.bold}>{customer.name}</Text>
        {!!customer.phone && (
          <Text style={s.sub}>
            {fullPhone ? customer.phone : "•••• " + customer.phone.slice(-4)}
          </Text>
        )}
      </View>
    </>
  );
}

/** One ledger entry, drawn as row `index` of a card with `count` rows. */
export function EntryRow({
  entry: e,
  index,
  count,
  masked,
  now,
  onProfile = false,
  onOpen,
}: {
  entry: Entry;
  index: number;
  count: number;
  masked: boolean;
  /** Dates entries from other days. Leave out below a day heading. */
  now?: Date;
  /** On a customer’s own page: shows the note instead of the name. */
  onProfile?: boolean;
  onOpen: (entry: Entry) => void;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  const date = new Date(e.created);
  const time = { hour: "numeric", minute: "2-digit" } as const;
  const stamp =
    !now || date.toDateString() === now.toDateString()
      ? date.toLocaleTimeString("en-US", time)
      : date.toLocaleString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
          ...time,
        });
  const credit = e.amount > 0;
  const kind = e.original ? "Reversal" : credit ? "Utang" : "Bayad";
  return (
    <Tap onPress={() => onOpen(e)} style={[s.row, slice(s, index, count)]}>
      <View style={[s.avatar, credit && { backgroundColor: c.warm }]}>
        <Icon
          name={credit ? "up" : "down"}
          color={credit ? c.onWarm : c.green}
        />
      </View>
      <View style={s.flex}>
        <Text style={s.bold}>{onProfile ? kind : e.name}</Text>
        <Text style={s.sub}>
          {e.reversal ? "Voided · " : ""}
          {onProfile ? "" : kind + " · "}
          {stamp}
        </Text>
        {onProfile && !!e.note && <Text style={s.sub}>{e.note}</Text>}
      </View>
      <Text style={credit ? s.bold : s.green}>
        {credit ? "+" : "−"}
        {masked ? "••••" : peso(Math.abs(e.amount))}
      </Text>
    </Tap>
  );
}
