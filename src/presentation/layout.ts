import { useWindowDimensions } from "react-native";

/** One place decides how screens adapt to the window. */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  // The width check keeps an open keyboard from looking like landscape.
  const short = height < 480 && width >= 560;
  return {
    compact: width <= 365,
    /** A phone on its side: little height to work with. */
    short,
    /** Tabs move to the side when there is width to spare. */
    rail: width >= 700 || short,
    /** Room for two columns beside the rail. */
    columns: width >= 760,
  };
}
