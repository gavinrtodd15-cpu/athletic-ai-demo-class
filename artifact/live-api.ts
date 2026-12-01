// Playable version: no backend, so the live send is simulated.
import type { LiveInfo, LiveSendResult } from "../src/lib/live-api";
export type { LiveInfo, LiveSendResult };

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function fetchLiveInfo(): Promise<LiveInfo> {
  return { name: "Gavin", sms: true, email: false, phone: "•••-•••-0000", emailMasked: null, practice: true };
}

export async function sendLive(): Promise<LiveSendResult> {
  await wait(1200);
  return { channel: "practice", to: "•••-•••-0000" };
}
