// sim.ts を、そのままブラウザで読める sim.js にする
import { readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
const at = (p) => new URL(p, import.meta.url);
writeFileSync(at("public/sim.js"), "// 自動生成。直すのは src/sim.ts\n" + stripTypeScriptTypes(readFileSync(at("src/sim.ts"), "utf8")));
