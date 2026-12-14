import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const defaultBuild = existsSync(path.join(projectRoot, 'dist/client')) ? 'dist/client' : 'dist';
const buildRoot = path.resolve(projectRoot, process.argv[2] ?? defaultBuild);
const playwrightCli = process.env.PW_WSL_BIN ?? '/home/allmaker/.local/bin/pw-wsl';
assert.ok(existsSync(path.join(buildRoot, 'index.html')), `Build output not found at ${buildRoot}; pass the build directory as the first argument.`);
assert.ok(existsSync(playwrightCli), `Playwright helper not found at ${playwrightCli}; set PW_WSL_BIN.`);

const contentTypes = { '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.pdf': 'application/pdf', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const server = createServer((request, response) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end(); return; }
  let target = path.resolve(buildRoot, `.${pathname}`);
  if (target !== buildRoot && !target.startsWith(`${buildRoot}${path.sep}`)) { response.writeHead(403).end(); return; }
  if (existsSync(target) && statSync(target).isDirectory()) target = path.join(target, 'index.html');
  if (!existsSync(target) && !path.extname(target)) target = path.join(target, 'index.html');
  if (!existsSync(target) || !statSync(target).isFile()) { response.writeHead(404).end('Not found'); return; }
  response.writeHead(200, { 'content-type': contentTypes[path.extname(target)] ?? 'application/octet-stream' });
  response.end(readFileSync(target));
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
const url = `http://127.0.0.1:${address.port}/`;
const session = `cli-client-smoke-${process.pid}`;
function invoke(command, ...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(playwrightCli, [`-s=${session}`, command, ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let timedOut = false;
    const timeout = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, 45000);
    child.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
    child.stderr.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
    child.on('error', (error) => { clearTimeout(timeout); reject(error); });
    child.on('close', (status) => {
      clearTimeout(timeout);
      try {
        assert.equal(timedOut, false, `${command} timed out\n${output}`);
        assert.equal(status, 0, output || `${command} exited with ${status}`);
        assert.doesNotMatch(output, /### Error|^error:/im, output);
        resolve(output);
      } catch (error) { reject(error); }
    });
  });
}

const browserCheck = `async () => {
  const input = page.getByRole("textbox", { name: "Portfolio command" });
  const checks = [
    ["help", ["Commands:", "personalprojects"]],
    ["about", ["Amirali Daliri", "Engineering work since April 2021"]],
    ["projects", ["Kasb Platform", "PetaProc", "AllKnower", "AllCodex", "AryaMehr Calendar", "AllTracker"]],
    ["repos", ["Case study"]],
    ["kasb", ["Kasb Platform", "Status:"]],
    ["petaproc", ["PetaProc", "Status:"]],
    ["personalprojects", ["AllKnower", "AllCodex", "AryaMehr Calendar", "AllTracker"]],
    ["simurgh", ["Simurgh"]],
    ["allknower", ["AllKnower"]],
    ["allcodex", ["AllCodex"]],
    ["aryamehr", ["AryaMehr Calendar"]],
    ["alltracker", ["AllTracker"]],
    ["bounty", ["Freelance", "Software Engineer", "Apr 2021"]],
    ["skills", ["LanceDB", "WebRTC"]],
    ["contact", ["amirali@allmaker.dev", "LinkedIn"]],
    ["resume", ["HTML resume", "Download the PDF resume"]],
    ["notes", ["A ledger is a boundary", "Retries need a source of truth"]],
    ["date", ["UTC"]],
    ["__proto__", ["Unknown command", "__proto__"]],
    ["constructor", ["Unknown command", "constructor"]],
    ["toString", ["Unknown command", "toString"]],
  ];
  for (const [command, expected] of checks) {
    await input.fill(command);
    await page.keyboard.press("Enter");
    const result = await page.locator("#cli-output > :last-child").innerText();
    if (!expected.every((item) => result.includes(item))) throw new Error(JSON.stringify({ command, expected, result }));
  }
  await input.fill("pet");
  await input.press("Tab");
  if (await input.inputValue() !== "petaproc") throw new Error("unique Tab completion failed");
  await input.press("Tab");
  if (await page.getByRole("button", { name: "Run" }).evaluate((el) => document.activeElement !== el)) throw new Error("Tab on a completed command trapped focus");
  await input.fill("p");
  await input.press("Tab");
  if (await input.inputValue() !== "p" || await page.getByRole("button", { name: "Run" }).evaluate((el) => document.activeElement !== el)) throw new Error("ambiguous Tab completion trapped keyboard focus");
  await input.fill("draft");
  await page.keyboard.press("ArrowUp");
  if (await input.inputValue() !== "toString") throw new Error("history previous failed");
  await page.keyboard.press("ArrowDown");
  if (await input.inputValue() !== "draft") throw new Error("history draft restoration failed");
  await input.fill("clear");
  await page.keyboard.press("Enter");
  if (await page.locator("#cli-output").innerText() !== "") throw new Error("clear did not empty the console");
  if (!(await page.locator("#cli-status").innerText()).includes("cleared")) throw new Error("clear did not announce completion");
}`;

try {
  await invoke('open', url);
  await invoke('run-code', browserCheck);
  const consoleOutput = await invoke('console', 'error');
  assert.match(consoleOutput, /Errors: 0/);
  console.log('CLI client smoke passed: 21 content/unknown-command cases, Tab completion, history, clear, and browser console.');
} finally {
  await new Promise((resolve) => {
    const child = spawn(playwrightCli, [`-s=${session}`, 'close'], { stdio: 'ignore' });
    child.on('error', resolve);
    child.on('close', resolve);
  });
  await new Promise((resolve) => server.close(resolve));
}
