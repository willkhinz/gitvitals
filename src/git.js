import { execFile } from "node:child_process";
import { GitVitalsError } from "./errors.js";

const US = "\x1f"; // field separator
const RS = "\x00"; // record separator

export function git(args, cwd) {
  return new Promise((resolve, reject) => {
    execFile("git", args, { cwd, maxBuffer: 256 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const stderrText = String(stderr || "").trim();
        if (/not a git repository/i.test(stderrText)) {
          reject(
            new GitVitalsError(`"${cwd}" is not inside a git repository.`, {
              hint: "Run gitvitals from within a repository, or pass a path: gitvitals analyze <path>",
            }),
          );
          return;
        }
        reject(new GitVitalsError(`git ${args[0]} failed: ${stderrText || err.message}`));
        return;
      }
      resolve(String(stdout));
    });
  });
}

export async function isRepo(path) {
  try {
    const out = await git(["rev-parse", "--is-inside-work-tree"], path);
    return out.trim() === "true";
  } catch {
    return false;
  }
}

function unquotePath(raw) {
  let p = raw;
  if (p.startsWith('"') && p.endsWith('"')) {
    p = p.slice(1, -1);
    p = p.replace(/\\([0-7]{3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
    p = p.replace(/\\"/g, '"').replace(/\\\\/g, "\\").replace(/\\t/g, "\t").replace(/\\n/g, "\n");
  }
  return p;
}

// numstat renders renames as `dir/{old => new}/file.js` or `{ => sub}`.
// Normalize to the post-rename path so churn tracks the current file.
export function normalizeNumstatPath(raw) {
  const unquoted = unquotePath(raw.trim());
  const braced = unquoted.replace(/\{[^{}]*=>\s*([^{}]*)\}/g, "$1");
  const renameMatch = braced.match(/^(.+?)\s+=>\s+(.+)$/);
  return (renameMatch ? renameMatch[2] : braced).replace(/\/{2,}/g, "/").replace(/^\//, "");
}

/**
 * @returns {Promise<Array<{hash:string, authorName:string, authorEmail:string,
 *   timestamp:number, subject:string, body:string,
 *   files:Array<{path:string, add:number, del:number}>}>>}
 */
export async function collectCommits(repoPath, { since } = {}) {
  const fmt =
    `${RS}%H${US}%an${US}%ae${US}%at${US}%s${US}%b${RS}`;
  const args = [
    "log",
    "--numstat",
    "-M",
    "--date-order",
    `--format=${fmt}`,
  ];
  if (since) args.push(`--since=${since}`);
  args.push("--");

  const out = await git(args, repoPath);
  return parseCommitLog(out);
}

export function parseCommitLog(out) {
  const commits = [];
  for (const chunk of out.split(RS)) {
    if (!chunk.trim()) continue;
    const nl = chunk.indexOf("\n");
    const headerPart = (nl === -1 ? chunk : chunk.slice(0, nl)).replace(/^\n/, "");
    const statBlock = nl === -1 ? "" : chunk.slice(nl + 1);

    const [hash, authorName, authorEmail, ts, subject, ...rest] = headerPart.split(US);
    if (!hash) continue;

    const files = [];
    for (const line of statBlock.split("\n")) {
      const m = line.match(/^(-?\d+)\t(-?\d+)\t(.+)$/);
      if (!m) continue;
      files.push({
        add: m[1] === "-" ? 0 : Number(m[1]),
        del: m[2] === "-" ? 0 : Number(m[2]),
        path: normalizeNumstatPath(m[3]),
      });
    }

    commits.push({
      hash,
      authorName: authorName ?? "unknown",
      authorEmail: authorEmail ?? "",
      timestamp: Number(ts) || 0,
      subject: subject ?? "",
      body: (rest.join(US) || "").trim(),
      files,
    });
  }
  return commits;
}

/**
 * Local branches with age metadata.
 * @returns {Promise<Array<{name:string, lastCommit:number, isCurrent:boolean}>>}
 */
export async function collectBranches(repoPath) {
  const out = await git(
    [
      "for-each-ref",
      "refs/heads",
      "--format=%(refname:short)\x1f%(committerdate:unix)\x1f%(HEAD)",
    ],
    repoPath,
  );
  return out
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [name, ts, head] = line.split(US);
      return { name, lastCommit: Number(ts) || 0, isCurrent: head.trim() === "*" };
    });
}

export async function collectMeta(repoPath) {
  const out = await git(["log", "-1", "--format=%h%x1f%at"], repoPath);
  const [headShort, ts] = out.trim().split(US);
  return { headShort, headTimestamp: Number(ts) || 0 };
}
