import { Text, View } from "react-native";
import type { Customer, Entry } from "../domain/activity";
import { clock, dateTime } from "./dates";
import { maskedPhone, signed } from "./format";
import { type, useCommon } from "./styles";
import { useTheme } from "./theme";
import { EntryBadge, ListRow } from "./ui";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({ customer }: { customer: Customer }) {
  const s = useCommon();
  const { people } = useTheme().colors;
  const [backgroundColor, color] = people[customer.id % people.length];
  return (
    <View style={[s.avatar, { backgroundColor }]}>
      <Text style={[s.action, { flexShrink: 0, color }]}>
        {initials(customer.name)}
      </Text>
    </View>
  );
}

/** Who a screen is about, for the green area at the top. */
export function CustomerHead({
  customer,
  text,
}: {
  customer: Customer;
  text?: string;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  return (
    <View style={[s.inline, { gap: 12 }]}>
      <Avatar customer={customer} />
      <View style={s.flex}>
        <Text style={[s.bold, { fontSize: type.heading, color: c.onPrimary }]}>
          {customer.name}
        </Text>
        {!!text && <Text style={[s.hint, { color: c.heroText }]}>{text}</Text>}
      </View>
    </View>
  );
}

/** A customer in a list. */
export function CustomerRow({
  customer,
  trailing,
  quiet = false,
  ...row
}: Omit<React.ComponentProps<typeof ListRow>, "title" | "trailing"> & {
  customer: Customer;
  /** A balance or status at the end of the row. */
  trailing?: string;
  /** For a status that needs no attention. */
  quiet?: boolean;
}) {
  const s = useCommon();
  return (
    <ListRow
      {...row}
      leading={<Avatar customer={customer} />}
      title={customer.name}
      text={maskedPhone(customer.phone)}
      trailing={
        trailing && <Text style={quiet ? s.hint : s.amount}>{trailing}</Text>
      }
    />
  );
}

export function EntryAmount({
  amount,
  masked,
}: {
  amount: number;
  masked?: boolean;
}) {
  const s = useCommon();
  const c = useTheme().colors;
  return (
    <Text style={[s.amount, amount < 0 && { color: c.green }]}>
      {signed(amount, masked)}
    </Text>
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
  const kind = e.original ? "Reversal" : e.amount > 0 ? "Utang" : "Bayad";
  const today =
    !now || new Date(e.created).toDateString() === now.toDateString();
  return (
    <ListRow
      index={index}
      count={count}
      onPress={() => onOpen(e)}
      leading={<EntryBadge credit={e.amount > 0} />}
      title={onProfile ? kind : e.name}
      text={[
        e.reversal && "Voided",
        !onProfile && kind,
        today ? clock(e.created) : dateTime(e.created, now),
      ]
        .filter(Boolean)
        .join(" · ")}
      note={onProfile ? e.note : undefined}
      trailing={<EntryAmount amount={e.amount} masked={masked} />}
    />
  );
}
