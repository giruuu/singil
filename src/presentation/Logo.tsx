import Svg, { Path } from "react-native-svg";
import { useTheme } from "./theme";

/**
 * A sari-sari store’s awning over a torn receipt. For green surfaces, like the
 * app icon. The same shapes are in design/logo.svg.
 */
export default function Logo({ size = 40 }: { size?: number }) {
  const c = useTheme().colors;
  return (
    <Svg width={size} height={size} viewBox="16 16 68 68" aria-hidden>
      <Path fill={c.lime} d={AWNING} />
      <Path fill={c.onPrimary} fillRule="evenodd" d={RECEIPT} />
    </Svg>
  );
}

const AWNING =
  "M30.5 18H69.5A4 4 0 0 1 73.2 20.5L82 43A8 8 0 0 1 66 43A8 8 0 0 1 50 43A8 8 0 0 1 34 43A8 8 0 0 1 18 43L26.8 20.5A4 4 0 0 1 30.5 18Z";
// Its top follows the awning. The two lines are cut out.
const RECEIPT =
  "M27 53.45A10.5 10.5 0 0 0 34 49.8A10.5 10.5 0 0 0 50 49.8A10.5 10.5 0 0 0 66 49.8A10.5 10.5 0 0 0 73 53.45V82L67.25 75.5L61.5 82L55.75 75.5L50 82L44.25 75.5L38.5 82L32.75 75.5L27 82Z" +
  "M39 58.75H61A2.25 2.25 0 0 1 61 63.25H39A2.25 2.25 0 0 1 39 58.75Z" +
  "M39 66.75H51A2.25 2.25 0 0 1 51 71.25H39A2.25 2.25 0 0 1 39 66.75Z";
