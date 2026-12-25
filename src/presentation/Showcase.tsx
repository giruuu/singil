import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { Appear, motionReduced } from "./motion";
import { useBackHandler } from "./Security";
import { place, type Box } from "./showcasePlace";
import { SpotContext, type SpotId, type Spots } from "./spot";
import { commonStyles, radius, type, useCommon } from "./styles";
import { themed, useTheme } from "./theme";
import { Button, TextButton } from "./ui";

export type ShowcaseStep = {
  spot: SpotId;
  title: string;
  text: string;
  /** Stays put while the screen scrolls, like the tabs. */
  fixed?: boolean;
};

// Scroll views in browsers can’t measure themselves in the window.
const measure = (
  node: Pick<ViewInstance, "getBoundingClientRect"> &
    Partial<Pick<ViewInstance, "measureInWindow">>,
) =>
  new Promise<Box>((done) =>
    node.measureInWindow
      ? node.measureInWindow((x, y, width, height) =>
          done({ x, y, width, height }),
        )
      : done(node.getBoundingClientRect()),
  );
const frame = () => new Promise((done) => requestAnimationFrame(done));

/**
 * Dims the screen, leaves one control lit, and explains it. Its children are
 * only looked at: touches go to the tour, never to the screen underneath.
 */
export default function Showcase({
  steps,
  index,
  onIndex,
  onExit,
  children,
}: {
  steps: readonly ShowcaseStep[];
  index: number;
  onIndex: (index: number) => void;
  onExit: () => void;
  children: ReactNode;
}) {
  const s = useStyles();
  const common = useCommon();
  const c = useTheme().colors;
  const insets = useSafeAreaInsets();
  const root = useRef<ViewInstance>(null);
  const spots = useRef<Spots>({
    nodes: new Map(),
    scroller: { current: null },
  }).current;
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [tip, setTip] = useState(0);
  const [found, setFound] = useState<Box>();
  const [searched, setSearched] = useState(false);
  const step = steps[index];
  const last = index === steps.length - 1;
  const next = () => (last ? onExit() : onIndex(index + 1));
  useBackHandler(() => (index ? onIndex(index - 1) : onExit()));

  const announcement = `Step ${index + 1} of ${steps.length}. ${step.title}. ${step.text}`;
  useEffect(() => {
    // Android and web read the live region below instead.
    if (Platform.OS === "ios")
      AccessibilityInfo.announceForAccessibility(announcement);
  }, [announcement]);

  // A new screen needs a moment to lay out, so look until its spot is still.
  useEffect(() => {
    let active = true;
    async function look() {
      let before = "";
      let scrolled = false;
      for (let tries = 0; active && tries < 90; tries++) {
        await frame();
        const node = spots.nodes.get(step.spot);
        if (!active || !root.current || !node) continue;
        const [base, at] = await Promise.all([
          measure(root.current),
          measure(node),
        ]);
        const now = JSON.stringify(at);
        if (!at.width || now !== before) {
          before = now;
          continue;
        }
        const box = { ...at, x: at.x - base.x, y: at.y - base.y };
        const view = spots.scroller.current?.getNativeScrollRef();
        const inner = spots.scroller.current?.getInnerViewRef();
        if (!scrolled && !step.fixed && view && inner) {
          scrolled = true;
          const [port, page] = await Promise.all([
            measure(view),
            measure(inner),
          ]);
          // Off screen, or no room beside it for the explanation.
          if (
            at.y < port.y ||
            at.y + at.height > port.y + port.height ||
            !place(box, { width: 0, height: tip }, size, insets).fits
          ) {
            const y = Math.max(0, at.y - page.y - 10);
            spots.scroller.current?.scrollTo({ y, animated: false });
            continue;
          }
        }
        if (!active) return;
        setSearched(true);
        return setFound((old) =>
          JSON.stringify(old) === JSON.stringify(box) ? old : box,
        );
      }
      // Explain the step even when there is nothing to light.
      if (!active) return;
      setSearched(true);
      setFound(undefined);
    }
    look();
    return () => {
      active = false;
    };
  }, [spots, step, size, tip, insets.top, insets.bottom]);

  const hole = useGlide(found);
  const { width, height } = size;
  const corner = hole && Math.min(radius.lg, hole.height / 2 + 6);
  const at = found && place(found, { width, height: tip }, size, insets);
  return (
    <View
      ref={root}
      style={common.page}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
    >
      <View style={common.flex} pointerEvents="none" aria-hidden>
        <SpotContext.Provider value={spots}>{children}</SpotContext.Provider>
      </View>
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        <Svg
          width={width}
          height={height}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Path
            fill={c.scrim}
            fillRule="evenodd"
            d={
              `M0 0H${width}V${height}H0Z` + (hole ? cutOut(hole, corner!) : "")
            }
          />
        </Svg>
        {hole && (
          <Pressable
            aria-hidden
            testID="tour-spot"
            focusable={false}
            tabIndex={-1}
            onPress={next}
            style={[
              s.target,
              {
                left: hole.x - 6,
                top: hole.y - 6,
                width: hole.width + 12,
                height: hole.height + 12,
              },
            ]}
          >
            <Pulse style={[s.ring, { borderRadius: corner }]} />
          </Pressable>
        )}
        <View
          testID="tour-tip"
          onLayout={({ nativeEvent }) => setTip(nativeEvent.layout.height)}
          style={[
            s.tip,
            !searched && { opacity: 0 },
            at
              ? { left: at.x, top: at.y, width: at.width }
              : { left: 16, right: 16, bottom: 16 + insets.bottom },
          ]}
        >
          {at?.arrow && (
            <View
              style={[
                s.arrow,
                { left: at.arrow.x - 8 },
                at.arrow.up ? { top: -8 } : { bottom: -8 },
              ]}
            />
          )}
          <Appear key={index} style={s.card}>
            <View
              accessible
              accessibilityLiveRegion="polite"
              style={{ gap: 4 }}
            >
              <Text style={s.count}>
                Practice · {index + 1} of {steps.length}
              </Text>
              <Text accessibilityRole="header" style={common.heading}>
                {step.title}
              </Text>
              <Text style={common.hint}>{step.text}</Text>
            </View>
            <View style={common.line}>
              {last ? (
                <View />
              ) : (
                <TextButton
                  label="Skip tour"
                  color={c.muted}
                  onPress={onExit}
                />
              )}
              <View style={[common.inline, { gap: 8 }]}>
                {index > 0 && (
                  <TextButton
                    tonal
                    label="Previous"
                    onPress={() => onIndex(index - 1)}
                  />
                )}
                <Button
                  label={last ? "Finish tour" : "Next"}
                  onPress={next}
                  style={s.next}
                />
              </View>
            </View>
          </Appear>
        </View>
      </View>
    </View>
  );
}

/** A rounded rectangle drawn 6 points outside `box`. */
function cutOut({ x, y, width, height }: Box, r: number) {
  const w = width + 12 - 2 * r;
  const h = height + 12 - 2 * r;
  const arc = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`;
  return (
    `M${x - 6 + r} ${y - 6}h${w}${arc(r, r)}v${h}${arc(-r, r)}` +
    `h${-w}${arc(-r, -r)}v${-h}${arc(r, -r)}Z`
  );
}

/** Slides from one box to the next instead of jumping. */
function useGlide(target?: Box) {
  const [box, setBox] = useState(target);
  const shown = useRef(target);
  useEffect(() => {
    const from = shown.current;
    const show = (next?: Box) => {
      shown.current = next;
      setBox(next);
    };
    if (!from || !target || motionReduced()) return show(target);
    let start = 0;
    const tick = (time: number) => {
      start ||= time;
      const t = Math.min(1, (time - start) / 260);
      const mix = (key: keyof Box) =>
        from[key] + (target[key] - from[key]) * (1 - (1 - t) ** 3);
      show({
        x: mix("x"),
        y: mix("y"),
        width: mix("width"),
        height: mix("height"),
      });
      if (t < 1) request = requestAnimationFrame(tick);
    };
    let request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [target]);
  return box;
}

function Pulse({
  style,
}: {
  style: React.ComponentProps<typeof View>["style"];
}) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (motionReduced()) return;
    const to = (toValue: number) =>
      Animated.timing(value, { toValue, duration: 800, useNativeDriver: true });
    const loop = Animated.loop(Animated.sequence([to(1), to(0)]));
    loop.start();
    return () => loop.stop();
  }, [value]);
  const opacity = value.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.35],
  });
  return <Animated.View style={[style, { opacity }]} />;
}

const useStyles = themed((c) => {
  const common = commonStyles(c);
  return StyleSheet.create({
    target: { position: "absolute" },
    ring: { flex: 1, borderWidth: 2, borderColor: c.lime },
    tip: { position: "absolute" },
    card: {
      ...common.panel,
      gap: 12,
      boxShadow: c.shadow.hero,
    },
    arrow: {
      position: "absolute",
      width: 16,
      height: 16,
      backgroundColor: c.surface,
      transform: [{ rotate: "45deg" }],
    },
    count: { fontSize: type.caption, fontWeight: "700", color: c.green },
    next: { minHeight: 44, paddingVertical: 8 },
  });
});
