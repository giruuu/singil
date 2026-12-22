import { StyleSheet } from "react-native";
import { perPalette, useTheme } from "./theme";
export const tabs = ["Home", "Customers", "Activity", "Settings"] as const;

// The only sizes and corners screens may use; tests/design.test.mjs checks.
export const type = {
  caption: 12,
  small: 14,
  body: 16,
  heading: 18,
  title: 24,
  display: 28,
};
export const radius = { sm: 12, md: 16, lg: 20, pill: 999 };

export const commonStyles = perPalette((c) =>
  StyleSheet.create({
    flex: { flex: 1 },
    page: { flex: 1, backgroundColor: c.bg },
    body: {
      padding: 20,
      paddingBottom: 32,
      width: "100%",
      maxWidth: 580,
      alignSelf: "center",
    },
    // Two columns when there is room, stacked otherwise.
    wideBody: { maxWidth: 1080, paddingHorizontal: 28 },
    columns: { flexDirection: "row", alignItems: "flex-start", gap: 28 },
    column: { flex: 1, minWidth: 0 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: 16,
    },
    line: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
      flexWrap: "wrap",
    },
    inline: { flexDirection: "row", alignItems: "center", gap: 6 },

    // Text
    title: {
      fontSize: type.title,
      fontWeight: "700",
      letterSpacing: -0.7,
      color: c.ink,
      flexShrink: 1,
    },
    heading: {
      fontSize: type.heading,
      fontWeight: "700",
      letterSpacing: -0.3,
      color: c.ink,
      flexShrink: 1,
    },
    // Labels a group inside a section, such as one day.
    subheading: {
      fontSize: type.small,
      fontWeight: "600",
      color: c.muted,
      marginTop: 16,
      marginBottom: 8,
    },
    copy: { fontSize: type.body, lineHeight: 23, color: c.ink },
    bold: { fontSize: type.body, fontWeight: "600", color: c.ink },
    hint: { fontSize: type.small, lineHeight: 20, color: c.muted },
    amount: {
      fontSize: type.body,
      fontWeight: "700",
      color: c.ink,
      fontVariant: ["tabular-nums"],
    },
    action: {
      flexShrink: 1,
      fontSize: type.body,
      fontWeight: "700",
      textAlign: "center",
      color: c.green,
    },
    center: { textAlign: "center" },
    error: { fontSize: type.small, lineHeight: 20, color: c.error },

    // Surfaces
    panel: {
      backgroundColor: c.surface,
      borderRadius: radius.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.card,
    },
    // Rows drawn as slices of one card, so long lists can stay virtualized.
    slice: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      minHeight: 64,
      backgroundColor: c.surface,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderBottomWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.card,
    },
    sliceFirst: {
      borderTopWidth: 1,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
    },
    sliceLast: {
      borderBottomLeftRadius: radius.lg,
      borderBottomRightRadius: radius.lg,
    },
    avatar: {
      width: 40,
      height: 40,
      borderRadius: radius.pill,
      backgroundColor: c.tint,
      alignItems: "center",
      justifyContent: "center",
    },

    // Controls
    button: {
      backgroundColor: c.primary,
      borderRadius: radius.md,
      minHeight: 54,
      paddingVertical: 12,
      paddingHorizontal: 16,
      alignItems: "center",
      justifyContent: "center",
      flexDirection: "row",
      gap: 8,
      boxShadow: c.shadow.button,
    },
    outlined: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.control,
      boxShadow: c.shadow.card,
    },
    link: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: 44,
      minWidth: 44,
    },
    tonal: {
      paddingHorizontal: 14,
      borderRadius: radius.pill,
      backgroundColor: c.tint,
    },
    round: {
      width: 44,
      height: 44,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.card,
    },
    field: {
      backgroundColor: c.surface,
      borderWidth: 1.5,
      borderColor: c.control,
      borderRadius: radius.md,
      paddingHorizontal: 14,
    },
    active: { borderColor: c.green },
    invalid: { borderColor: c.error },
    input: {
      minHeight: 50,
      fontSize: type.body,
      color: c.ink,
    },
    disabled: { opacity: 0.45 },

    // Tabs
    nav: {
      flexDirection: "row",
      padding: 10,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.nav,
    },
    rail: {
      paddingVertical: 12,
      paddingHorizontal: 8,
      gap: 14,
      width: 88,
      justifyContent: "center",
      backgroundColor: c.surface,
      borderRightWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.nav,
    },
    // Holds the one button a form leads to.
    footer: {
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 12,
      backgroundColor: c.surface,
      borderTopWidth: 1,
      borderColor: c.line,
      boxShadow: c.shadow.nav,
    },
    pill: {
      width: 58,
      height: 32,
      borderRadius: radius.pill,
      alignItems: "center",
      justifyContent: "center",
    },
    tabLabel: { fontSize: type.caption, fontWeight: "600" },
  }),
);
export const useCommon = () => commonStyles(useTheme().colors);
export type CommonStyles = ReturnType<typeof commonStyles>;
