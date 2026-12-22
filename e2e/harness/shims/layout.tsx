import { View, type ViewProps } from "react-native-web";

export function SafeAreaProvider({ children }: React.PropsWithChildren) {
  return <View style={{ flex: 1 }}>{children}</View>;
}
export function SafeAreaView({ style, children }: ViewProps) {
  return <View style={style}>{children}</View>;
}
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });

type Point = { x: number; y: number };
type Gradient = ViewProps & {
  colors: string[];
  start?: Point;
  end?: Point;
  locations?: number[];
};
export function LinearGradient({
  colors, start = { x: 0, y: 0 }, end = { x: 0, y: 1 }, locations, style, ...props
}: Gradient) {
  const angle = Math.atan2(end.x - start.x, start.y - end.y);
  const stops = colors.map((color, i) => locations?.[i] == null ? color : color + " " + locations[i] * 100 + "%");
  const backgroundImage = `linear-gradient(${angle}rad, ${stops.join(", ")})`;
  return <View {...props} style={[style, { backgroundImage } as ViewProps["style"]]} />;
}
