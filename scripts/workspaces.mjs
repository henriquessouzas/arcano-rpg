// Roda um script npm em todos os workspaces que o declaram.
// Diferente de `npm run <script> --workspaces`, não falha quando ainda não há workspaces.
import { execSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const script = process.argv[2];
if (!script) {
  console.error("Uso: node scripts/workspaces.mjs <script>");
  process.exit(1);
}

const roots = ["packages", "apps"];
const workspaces = roots
  .filter((root) => existsSync(root))
  .flatMap((root) => readdirSync(root).map((dir) => join(root, dir, "package.json")))
  .filter((file) => existsSync(file))
  .map((file) => JSON.parse(readFileSync(file, "utf8")))
  .filter((pkg) => pkg.scripts?.[script]);

if (workspaces.length === 0) {
  console.log(`Nenhum workspace com o script "${script}".`);
}
for (const pkg of workspaces) {
  console.log(`\n> ${pkg.name}: ${script}`);
  execSync(`npm run ${script} --workspace ${pkg.name}`, { stdio: "inherit" });
}
