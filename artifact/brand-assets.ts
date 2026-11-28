// Single-page build: the mockup is inlined as a data URL.
import mockup from "../public/canva/mockup.jpg";
// esbuild's dataurl loader gives a string; the Next.js type says StaticImageData.
export const MOCKUP_SRC = mockup as unknown as string;
