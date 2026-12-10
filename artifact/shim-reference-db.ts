// The playable artifact has no accounts, so there are no saved programs to read.
export const useReferenceCount = (enabled: boolean): number | null => (enabled ? null : null);
