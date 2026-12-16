import fs from "node:fs";

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
const key = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || "";
const file = new URL("../js/public-config.js", import.meta.url);

if (!url || !key) {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, "export const publicConfig = { supabaseUrl: \"\", supabaseAnonKey: \"\" };\n");
  }
  process.exit(0);
}

fs.writeFileSync(
  file,
  `export const publicConfig = ${JSON.stringify({ supabaseUrl: url, supabaseAnonKey: key }, null, 2)};\n`,
);
