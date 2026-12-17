import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const work = mkdtempSync(join(tmpdir(), "oci-package-"));
const subject = "synthetic.gitlab.signature";
const session = "synthetic-session-secret";
const client = "synthetic-client:synthetic-password";
const basic = Buffer.from(client).toString("base64");
let attempts = 0;
let failures = 0;
let valid = true;
const server = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  valid &&=
    request.method === "POST" &&
    request.url === "/oauth2/v1/token" &&
    request.headers.authorization === "Basic " + basic &&
    new URLSearchParams(body).get("subject_token") === subject;
  const failed = ++attempts <= failures;
  response.writeHead(failed ? 503 : 200, { "Content-Type": "application/json" });
  response.end(JSON.stringify(failed ? { error: session } : { token: session }));
});

async function check(platform, variable, failuresBeforeSuccess) {
  attempts = 0;
  failures = failuresBeforeSuccess;
  const home = join(work, platform);
  const child = spawn(join(work, "node_modules/.bin/oci-token-exchange"), [], {
    cwd: work,
    env: {
      PATH: process.env.PATH,
      HOME: home,
      OCI_HOME: home,
      DEBUG: "true",
      PLATFORM: platform,
      [variable]: subject,
      OIDC_CLIENT_IDENTIFIER: client,
      DOMAIN_BASE_URL: "http://127.0.0.1:" + server.address().port,
      OCI_REGION: "us-ashburn-1",
      OCI_TENANCY: "test-tenancy",
      RETRY_COUNT: "1",
    },
    timeout: 20000,
  });
  let logs = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", chunk => {
      logs += chunk;
    });
  }
  const [code] = await once(child, "close");
  // Never include captured output in assertion failures.
  for (const secret of [subject, session, ...client.split(":"), basic, "PRIVATE KEY"]) {
    assert.ok(!logs.includes(secret), "Sensitive data in " + platform + " logs");
  }
  assert.ok(logs.includes("Debug mode enabled"));
  assert.ok(valid, "Invalid exchange request");
  assert.equal(attempts, Math.min(failures + 1, 2));
  assert.equal(code, failures > 1 ? 1 : 0);
  if (code === 0) {
    const dir = join(home, ".oci/sessions/DEFAULT");
    assert.ok(readFileSync(join(dir, "token"), "utf8") === session);
    const key = readFileSync(join(dir, "private_key.pem"), "utf8");
    assert.ok(!logs.includes(key.split("\n")[1]), "Private key material in logs");
  }
}

try {
  const npm = (...args) =>
    execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
      cwd: args[0] === "pack" ? process.cwd() : work,
      stdio: "inherit",
      env: { ...process.env, HUSKY: "0" },
    });
  npm("pack", "--pack-destination", work);
  const [archive] = readdirSync(work).filter(name => name.endsWith(".tgz"));
  const manifest = join(work, "package.json");
  writeFileSync(manifest, '{"private":true}');
  npm("install", "--ignore-scripts", "--no-audit", "--no-fund", join(work, archive));
  const installed = createRequire(manifest)("@gtrevorrow/oci-token-exchange");
  for (const name of ["main", "tokenExchange", "tokenExchangeJwtToUpst", "configureOciCli"]) {
    assert.equal(typeof installed[name], "function", name);
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  await check("gitlab", "CI_JOB_JWT_V2", 0);
  await check("bitbucket", "BITBUCKET_STEP_OIDC_TOKEN", 1);
  await check("local", "LOCAL_OIDC_TOKEN", 2);
  if (process.argv[2] === "--output") {
    copyFileSync(join(work, archive), process.argv[3]);
  }
  console.log("Installed npm library and CLI passed package checks.");
} finally {
  server.close();
  rmSync(work, { recursive: true, force: true });
}
