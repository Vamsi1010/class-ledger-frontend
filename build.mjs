import { build } from "esbuild";
import { cp } from "node:fs/promises";
await cp("public", "dist", { recursive: true });
await build({
  entryPoints: ["main.jsx"],
  bundle: true,
  minify: true,
  legalComments: "eof",
  outfile: "dist/app.js",
  define: {
    TEMPORARY: JSON.stringify(process.env.TEMPORARY_DEMO === "true"),
    SERVER: JSON.stringify(process.env.API_ORIGIN || ""),
  },
});
