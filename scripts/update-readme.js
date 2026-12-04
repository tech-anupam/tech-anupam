// scripts/update-readme.js
const fs = require("fs");

const USERNAME = "tech-anupam";
const TOKEN = process.env.GITHUB_TOKEN;
const README_PATH = "README.md";

if (!TOKEN) {
  throw new Error("GITHUB_TOKEN is required to update the profile README.");
}

const headers = {
  Authorization: `Bearer ${TOKEN}`,
  Accept: "application/vnd.github+json",
  "User-Agent": USERNAME,
};

async function ghFetch(url) {
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} -> ${res.status} ${await res.text()}`);
  return res.json();
}

async function getAllRepos() {
  let page = 1;
  let all = [];
  while (true) {
    const batch = await ghFetch(
      `https://api.github.com/users/${USERNAME}/repos?per_page=100&page=${page}&type=owner&sort=pushed&direction=desc`
    );
    all = all.concat(batch);
    if (batch.length < 100) break;
    page++;
  }
  return all.filter((repo) => !repo.fork && repo.name !== USERNAME);
}

function groupByLanguage(repos) {
  const groups = {};
  for (const repo of repos) {
    const language = repo.language || "Other";
    if (!groups[language]) groups[language] = [];
    groups[language].push(repo);
  }
  return Object.entries(groups)
    .map(([language, languageRepos]) => [
      language,
      languageRepos.sort(
        (a, b) =>
          b.stargazers_count - a.stargazers_count ||
          a.name.localeCompare(b.name)
      ),
    ])
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function escapeMarkdown(value) {
  return value.replace(/([\\`*_{}\[\]()#+.!|>])/g, "\\$1");
}

function buildSection(repos) {
  const grouped = groupByLanguage(repos);
  const totalStars = repos.reduce((total, repo) => total + repo.stargazers_count, 0);
  const lines = [`**${repos.length} repositories · ${totalStars} stars**`, ""];

  for (const [language, repoList] of grouped) {
    lines.push(`<details>`);
    lines.push(
      `<summary><strong>${escapeHtml(language)}</strong> (${repoList.length})</summary>`
    );
    lines.push("");
    for (const repo of repoList) {
      const description = repo.description
        ? ` — ${escapeMarkdown(repo.description.replace(/\s+/g, " ").trim())}`
        : "";
      const stars =
        repo.stargazers_count > 0 ? ` · ★ ${repo.stargazers_count}` : "";
      lines.push(`- [${repo.name}](${repo.html_url})${description}${stars}`);
    }
    lines.push("");
    lines.push("</details>");
    lines.push("");
  }

  return lines.join("\n").trim();
}

function formatActivity(event) {
  const repository = event.repo?.name;
  const payload = event.payload || {};
  if (!repository) return null;

  if (event.type === "PushEvent") {
    const commit = payload.commits?.at(-1);
    if (!commit?.sha) return null;
    return `Pushed to [${repository}](https://github.com/${repository}/commit/${commit.sha})`;
  }

  if (event.type === "PullRequestEvent") {
    const pullRequest = payload.pull_request;
    if (!pullRequest || !["opened", "closed", "reopened"].includes(payload.action)) {
      return null;
    }
    const action =
      payload.action === "closed" && pullRequest.merged
        ? "Merged"
        : payload.action === "closed"
          ? "Closed"
          : payload.action === "reopened"
            ? "Reopened"
            : "Opened";
    return `${action} [#${pullRequest.number} · ${repository}](${pullRequest.html_url})`;
  }

  if (event.type === "IssuesEvent") {
    const issue = payload.issue;
    if (
      !issue ||
      issue.pull_request ||
      !["opened", "closed", "reopened"].includes(payload.action)
    ) {
      return null;
    }
    const action =
      payload.action === "reopened"
        ? "Reopened"
        : payload.action === "closed"
          ? "Closed"
          : "Opened";
    return `${action} issue [#${issue.number} · ${repository}](${issue.html_url})`;
  }

  if (event.type === "ReleaseEvent" && payload.release?.html_url) {
    return `Published a release in [${repository}](${payload.release.html_url})`;
  }

  return null;
}

async function getRecentActivity() {
  const events = await ghFetch(
    `https://api.github.com/users/${USERNAME}/events/public?per_page=100`
  );
  return events
    .map((event) => {
      const activity = formatActivity(event);
      if (!activity) return null;
      const date = new Date(event.created_at).toISOString().slice(0, 10);
      return `- ${activity} · ${date}`;
    })
    .filter(Boolean)
    .slice(0, 5)
    .join("\n");
}

function replaceSection(content, marker, replacement) {
  const start = `<!--START_SECTION:${marker}-->`;
  const end = `<!--END_SECTION:${marker}-->`;
  const startIndex = content.indexOf(start);
  const endIndex = content.indexOf(end, startIndex + start.length);
  if (startIndex === -1 || endIndex === -1) {
    throw new Error(`Missing or misplaced README markers for "${marker}".`);
  }
  if (content.indexOf(start, startIndex + start.length) !== -1) {
    throw new Error(`Duplicate README start marker for "${marker}".`);
  }
  if (content.indexOf(end, endIndex + end.length) !== -1) {
    throw new Error(`Duplicate README end marker for "${marker}".`);
  }

  return (
    content.slice(0, startIndex + start.length) +
    "\n" +
    replacement +
    "\n" +
    content.slice(endIndex)
  );
}

async function main() {
  let readme = fs.readFileSync(README_PATH, "utf8");
  const [repos, activity] = await Promise.all([
    getAllRepos(),
    getRecentActivity(),
  ]);
  readme = replaceSection(
    readme,
    "all-repos",
    buildSection(repos) || "_No public repositories found._"
  );
  readme = replaceSection(
    readme,
    "activity",
    activity || "_No recent public activity available._"
  );
  const timestamp = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  readme = replaceSection(readme, "last-updated", timestamp);
  fs.writeFileSync(README_PATH, readme);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});