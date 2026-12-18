const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const projectRoot = path.resolve(__dirname, "..");
const pfxPath = path.join(projectRoot, "certs", "acbric-codesign.pfx");
const passwordPath = path.join(projectRoot, "certs", "password.txt");
const extraArgs = process.argv.slice(2);
const env = { ...process.env };
if (fs.existsSync(pfxPath) &&
    fs.existsSync(passwordPath) &&
    !env.CSC_LINK &&
    !env.WIN_CSC_LINK) {
    const certPassword = fs.readFileSync(passwordPath, "utf8").trim();
    env.CSC_LINK = pfxPath;
    env.WIN_CSC_LINK = pfxPath;
    env.CSC_KEY_PASSWORD = certPassword;
    env.WIN_CSC_KEY_PASSWORD = certPassword;
    console.log(`[build-release] Signing with ${path.relative(projectRoot, pfxPath)}`);
}
else if (!env.CSC_LINK && !env.WIN_CSC_LINK) {
    console.warn("[build-release] No code signing certificate found (certs/acbric-codesign.pfx); building unsigned.");
}
function run(command, args) {
    const result = spawnSync(command, args, {
        cwd: projectRoot,
        env,
        stdio: "inherit",
        shell: process.platform === "win32"
    });
    if (result.status !== 0) {
        process.exit(result.status ?? 1);
    }
}
run("npm", ["run", "build"]);
run("npx", [
    "electron-builder",
    "--win",
    "portable",
    "nsis",
    ...extraArgs
]);
