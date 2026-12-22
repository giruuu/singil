import { useLayoutEffect, useState } from "react";
import { Text as WebText, ScrollView as WebScroll } from "react-native-web";
import type { AlertButton, TextProps } from "react-native";
import type { State } from "../testApi";

export * from "react-native-web";

export function Text({ adjustsFontSizeToFit, minimumFontScale, ...props }: TextProps) {
  return <WebText {...props} />;
}
export function ScrollView({ keyboardDismissMode, ...props }: React.ComponentProps<typeof WebScroll>) {
  return <WebScroll {...props} />;
}

type Dialog = { title: string; message?: string; buttons: AlertButton[] };
let show: (dialog: Dialog) => void;
export const Alert = {
  alert(title: string, message?: string, buttons: AlertButton[] = [{ text: "OK" }]) {
    show({ title, message, buttons });
  },
};
export function AlertHost() {
  const [dialog, setDialog] = useState<Dialog>();
  useLayoutEffect(() => { show = setDialog; }, []);
  if (!dialog) return null;
  return (
    <div role="alertdialog" aria-modal="true" aria-labelledby="alert-title">
      <section>
        <h2 id="alert-title">{dialog.title}</h2>
        {dialog.message && <p>{dialog.message}</p>}
        {dialog.buttons.map((button, index) => (
          <button key={index} autoFocus={index === 0} onClick={() => {
            setDialog(undefined);
            button.onPress?.();
          }}>{button.text}</button>
        ))}
      </section>
    </div>
  );
}

export const Share = {
  async share({ message }: { message: string }) {
    const api = window.__singilTest;
    api.sharedMessages.push(message);
    if (api.shareShouldFail) throw new Error("Share failed");
    return { action: "sharedAction" };
  },
};

const states = new Set<(state: State) => void>();
export const AppState = {
  currentState: "active" as State,
  addEventListener(_: "change", cb: (state: State) => void) {
    states.add(cb);
    return { remove: () => states.delete(cb) };
  },
};
export function setAppState(state: State) {
  AppState.currentState = state;
  for (const cb of [...states]) cb(state);
}

// The browser has no native dialogs or keyboard to recolor.
export const Appearance = { setColorScheme() {} };

const back = new Set<() => boolean>();
export const BackHandler = {
  addEventListener(_: "hardwareBackPress", cb: () => boolean) {
    back.add(cb);
    return { remove: () => back.delete(cb) };
  },
};
export const pressBack = () => [...back].reverse().some(cb => cb() === true);
const motion = matchMedia("(prefers-reduced-motion: reduce)");
export const AccessibilityInfo = {
  isReduceMotionEnabled: async () => motion.matches,
  addEventListener(_: "reduceMotionChanged", cb: (reduced: boolean) => void) {
    const update = () => cb(motion.matches);
    motion.addEventListener("change", update);
    return { remove: () => motion.removeEventListener("change", update) };
  },
  announceForAccessibility(message: string) {
    window.__singilTest.announcements.push(message);
  },
};
