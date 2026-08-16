export type Density = "comfortable" | "compact";

export interface UserPreferences {
  userId: string;
  accentColor: string;
  density: Density;
  sidebarCollapsed: boolean;
}

export const DEFAULT_USER_PREFERENCES: Omit<UserPreferences, "userId"> = {
  accentColor: "#1D9E75",
  density: "comfortable",
  sidebarCollapsed: false,
};
