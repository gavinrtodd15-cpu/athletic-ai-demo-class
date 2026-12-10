// Builds the playable single-page version of Athletic AI: dist/athletic-ai.html
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const here = path.join(root, "artifact");
const out = path.join(root, "dist");
mkdirSync(out, { recursive: true });

// 1. Tailwind CSS for every class used in src/ and artifact/.
execFileSync(
  path.join(root, "node_modules/.bin/tailwindcss"),
  ["-i", path.join(here, "styles.css"), "-o", path.join(out, "app.css"), "--minify"],
  { cwd: root, stdio: "inherit" },
);

// 2. JS bundle, with Next.js pieces swapped for single-page stand-ins.
const alias = {
  "next/link": path.join(here, "shim-link.tsx"),
  "next/navigation": path.join(here, "shim-navigation.ts"),
  "@/lib/auth": path.join(here, "shim-auth.tsx"),
  "@/lib/db": path.join(here, "shim-db.ts"),
  "@/lib/api": path.join(here, "api.ts"),
  "@/components/SampleTextCard": path.join(here, "shim-sampletext.tsx"),
  react: path.join(here, "react-global.ts"),
  "react-dom/client": path.join(here, "react-dom-global.ts"),
  zod: path.join(here, "zod-stub.ts"),
  "@/lib/brand-assets": path.join(here, "brand-assets.ts"),
};
const result = await build({
  entryPoints: [path.join(here, "entry.tsx")],
  bundle: true,
  minify: true,
  write: false,
  format: "iife",
  target: "es2020",
  jsx: "transform",
  jsxFactory: "React.createElement",
  jsxFragment: "React.Fragment",
  inject: [path.join(here, "jsx-inject.ts")],
  alias,
  plugins: [
    {
      name: "aliases",
      setup(b) {
        b.onResolve(
          { filter: /^(next\/link|next\/navigation|react|react-dom\/client|zod|@\/lib\/api|@\/components\/SampleTextCard|@\/lib\/brand-assets)$/ },
          (a) => ({ path: alias[a.path] }),
        );
      },
    },
  ],
  tsconfig: path.join(root, "tsconfig.json"),
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".jpg": "dataurl" },
  logLevel: "warning",
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const css = readFileSync(path.join(out, "app.css"), "utf8").replace(/<\/style/gi, "<\\/style");

const html = `<title>Athletic AI</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Big+Shoulders:wght@600..900&family=Instrument+Sans:wght@400..700&display=swap">
<style>${css}</style>
<div id="root"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js"></script>
<script>${js}</script>
`;
writeFileSync(path.join(out, "athletic-ai.html"), html);
console.log("wrote dist/athletic-ai.html", (html.length / 1024).toFixed(0) + " KB");
