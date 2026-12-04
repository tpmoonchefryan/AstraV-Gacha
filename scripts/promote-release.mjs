import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH));
const release = event.release;
if (event.action !== "published" || release?.draft !== false || release.prerelease !== false || !release.published_at ||
    release.tag_name.startsWith("content-") || event.repository.full_name !== "tpmoonchefryan/AstraV-Gacha") {
  throw new Error("Only a published game release can advance the Worker");
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const tag = release.tag_name;
git("check-ref-format", "refs/tags/" + tag);
const commit = git("rev-parse", "refs/tags/" + tag + "^{commit}");
if (commit !== process.env.GITHUB_SHA || commit !== git("rev-parse", "HEAD")) throw new Error("Verified release commit changed");
git("merge-base", "--is-ancestor", commit, "origin/main");
const site = ".release/site.json.gz";
const sha256 = createHash("sha256").update(fs.readFileSync(site)).digest("hex");
if (sha256 !== process.env.VERIFIED_SITE_SHA256) throw new Error("Downloaded artifact differs from the verified build");
const branch = "refs/heads/worker-production";
const remote = git("ls-remote", "--heads", "origin", branch);
const parents = [];
if (remote) {
  git("fetch", "--no-tags", "origin", branch);
  const previous = git("rev-parse", "FETCH_HEAD");
  const prior = JSON.parse(git("show", previous + ":release/release.json"));
  if (Date.parse(prior.publishedAt) > Date.parse(release.published_at) ||
      (prior.id === release.id && (prior.commit !== commit || prior.sha256 !== sha256))) {
    throw new Error("A newer or different artifact already owns this release");
  }
  parents.push("-p", previous);
}
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "astrav-promotion-"));
try {
  const tree = path.join(scratch, "tree");
  const out = path.join(tree, "release");
  fs.mkdirSync(out, { recursive: true });
  for (const file of ["prepare-worker.mjs", "wrangler.jsonc", "legacy-assets.json"]) {
    fs.copyFileSync(path.join("release", file), path.join(out, file));
  }
  fs.copyFileSync(site, path.join(out, "site.json.gz"));
  fs.writeFileSync(path.join(out, "release.json"), JSON.stringify({ id: release.id, tag, commit, sha256,
    publishedAt: release.published_at, run: process.env.GITHUB_RUN_ID, attempt: process.env.GITHUB_RUN_ATTEMPT }) + "\n");
  const dir = git("rev-parse", "--absolute-git-dir");
  const env = { ...process.env, GIT_INDEX_FILE: path.join(scratch, "index") };
  const staged = (...args) => execFileSync("git", ["--git-dir", dir, "--work-tree", tree, ...args], { cwd: tree, env, encoding: "utf8" }).trim();
  staged("add", "--", "release");
  const treeId = staged("write-tree");
  const sha = git("-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com",
    "commit-tree", treeId, ...parents, "-m", "Publish " + tag + " (" + commit.slice(0, 12) + ")");
  git("push", "origin", sha + ":" + branch);
  console.log("Submitted " + tag + " at " + commit + " to Workers Builds");
} finally { fs.rmSync(scratch, { recursive: true, force: true }); }
