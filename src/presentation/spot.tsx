import {
  createContext,
  useCallback,
  useContext,
  type ReactNode,
  type RefObject,
} from "react";
import {
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from "react-native";

/** The controls the guided tour can point at. */
export type SpotId =
  | "total"
  | "newCustomer"
  | "utang"
  | "amount"
  | "confirm"
  | "bayad"
  | "balance"
  | "settings";

export type Scroller = Pick<
  ScrollViewInstance,
  "scrollTo" | "getNativeScrollRef" | "getInnerViewRef"
>;
export type Spots = {
  nodes: Map<SpotId, ViewInstance>;
  scroller: RefObject<Scroller | null>;
};
/** Empty outside the tour, where marking a spot does nothing. */
export const SpotContext = createContext<Spots | null>(null);

/** A ref that lets the tour find this view. */
export function useSpot(id?: SpotId) {
  const spots = useContext(SpotContext);
  return useCallback(
    (node: ViewInstance | null) => {
      if (!spots || !id) return;
      if (node) spots.nodes.set(id, node);
      else spots.nodes.delete(id);
    },
    [spots, id],
  );
}
/** A ref for the scroll view that holds a screen’s spots. */
export function useSpotScroll() {
  const spots = useContext(SpotContext);
  return useCallback(
    (list: unknown) => {
      if (!spots) return;
      const view = list as
        (Scroller & { getScrollResponder?: () => unknown }) | null;
      spots.scroller.current = (view?.getScrollResponder?.() ??
        view) as Scroller | null;
    },
    [spots],
  );
}
/** Air around plain text, so the tour’s ring doesn’t touch it. */
export const room = { marginHorizontal: -6, paddingHorizontal: 6 };
export function Spot({
  id,
  style,
  children,
}: {
  id?: SpotId;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <View ref={useSpot(id)} collapsable={false} style={style}>
      {children}
    </View>
  );
}
