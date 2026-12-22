import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert } from "react-native";
import type { Channel, FeedbackService } from "../application/feedback";

type Feedback = {
  on: Record<Channel, boolean>;
  toggle: (channel: Channel) => void;
  signal: FeedbackService["signal"];
};
const FeedbackContext = createContext<Feedback | null>(null);

export function useFeedback() {
  const feedback = useContext(FeedbackContext);
  if (!feedback) throw new Error("useFeedback needs a FeedbackProvider");
  return feedback;
}

export function FeedbackProvider({
  feedback,
  children,
}: {
  feedback: FeedbackService;
  children: ReactNode;
}) {
  const [on, setOn] = useState(() => ({
    vibration: feedback.enabled("vibration"),
    sound: feedback.enabled("sound"),
  }));
  const value = useMemo<Feedback>(
    () => ({
      on,
      toggle(channel) {
        const next = !on[channel];
        setOn({ ...on, [channel]: next });
        try {
          feedback.set(channel, next);
        } catch {
          Alert.alert(
            "Couldn’t save this setting",
            "It may change back the next time Singil opens.",
          );
        }
      },
      signal: feedback.signal,
    }),
    [on, feedback],
  );
  return (
    <FeedbackContext.Provider value={value}>
      {children}
    </FeedbackContext.Provider>
  );
}
