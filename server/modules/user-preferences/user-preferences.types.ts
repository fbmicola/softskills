export type Density = "comfortable" | "compact";

export interface UserPreferences {
  userId: string;
  accentColor: string;
  density: Density;
  sidebarCollapsed: boolean;
  /** NULL = use the system default text for this slot. */
  feedbackSalutation: string | null;
  feedbackIntro: string | null;
  feedbackClosing: string | null;
}

/**
 * Three-state patch for the feedback template fields: a key absent from the
 * object leaves that column unchanged; `null` resets it to the system
 * default (NULL); a string sets that value. Distinct from the other
 * preference fields, which always carry a concrete value.
 */
export interface FeedbackTemplatePatch {
  feedbackSalutation?: string | null;
  feedbackIntro?: string | null;
  feedbackClosing?: string | null;
}

export const DEFAULT_USER_PREFERENCES: Omit<UserPreferences, "userId"> = {
  accentColor: "#1D9E75",
  density: "comfortable",
  sidebarCollapsed: false,
  feedbackSalutation: null,
  feedbackIntro: null,
  feedbackClosing: null,
};
