// The playable artifact has no accounts: always a signed-out visitor in the sample studio.
const value = {
  loaded: true,
  session: null,
  user: null,
  coachName: "Coach Mike",
  studioName: "",
  demoVisitor: true,
  enterDemo: () => {},
  leaveDemo: () => {},
  signOut: async () => {},
  recovering: false,
  finishRecovery: () => {},
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useAuth() {
  return value;
}

export async function accessToken(): Promise<string | null> {
  return null;
}
