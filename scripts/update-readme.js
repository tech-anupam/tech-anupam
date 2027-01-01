// scripts/update-readme.js
const fs = require("fs");

const USERNAME = "tech-anupam";
const TOKEN = process.env.PROFILE_READ_TOKEN;
const README_PATH = "README.md";

const FEATURED_PROJECTS = [
  { repo: "G1axScan", icon: "phone.svg", alt: "Android app" },
  {
    repo: "G1axDaily",
    title: "G1ax Daily",
    icon: "phone.svg",
    alt: "Android app",
  },
  {
    repo: "G1ax-Crystal-Optimizer",
    icon: "crystal.svg",
    alt: "Minecraft mod",
    modrinth: "g1axcrystaloptimizer",
  },
  {
    repo: "G1axSpearOptimizer",
    icon: "crystal.svg",
    alt: "Minecraft mod",
    modrinth: "g1axspearoptimizer",
  },
  { repo: "OpenShare", icon: "lock.svg", alt: "Privacy-focused project" },
  { repo: "LowYourTone", icon: "phone.svg", alt: "Android app" },
  { repo: "OyeSuno", icon: "phone.svg", alt: "Android app" },
  { repo: "BoardMyDelulu", icon: "phone.svg", alt: "Android app" },
  {
    repo: "BoardMyDelulu-PC",
    title: "BoardMyDelulu for PC",
    icon: "desktop.svg",
    alt: "Desktop app",
  },
  {
    repo: "G1axClientFabric",
    title: "G1ax Client",
    icon: "desktop.svg",
    alt: "Minecraft client",
  },
  { repo: "DeExtension", icon: "browser.svg", alt: "Browser extension" },
  {
    repo: "MariaReminds-ext",
    title: "MariaReminds",
    icon: "browser.svg",
    alt: "Browser extension",
  },
  { repo: "Portfolio", icon: "globe.svg", alt: "Website" },
  {
    repo: "engineering-skills",
    title: "Engineering Skills",
    icon: "code.svg",
    alt: "Developer tools",
  },
];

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
      `https://api.github.com/user/repos?affiliation=owner,collaborator,organization_member&visibility=all&per_page=100&page=${page}&sort=pushed&direction=desc`
    );
    all = all.concat(batch);
    if (batch.length < 100) break;
    page++;
  }
  return filterAccessibleRepos(all);
}

function filterAccessibleRepos(repos) {
  const profileRepository = `${USERNAME}/${USERNAME}`.toLowerCase();
  return repos.filter(
    (repo) => repo.full_name?.toLowerCase() !== profileRepository
  );
}

function assertPrivateRepositoriesVisible(repos) {
  if (!repos.some((repo) => repo.private)) {
    throw new Error(
      "PROFILE_READ_TOKEN cannot see any private repositories. Grant it read access to private repositories, then rerun the workflow."
    );
  }
}

function groupByLanguage(repos) {
  const groups = new Map();
  for (const repo of repos) {
    const language = repo.language || "Other";
    if (!groups.has(language)) {
      groups.set(language, { publicRepos: [], privateCount: 0 });
    }
    const group = groups.get(language);
    if (repo.private) {
      group.privateCount++;
    } else {
      group.publicRepos.push(repo);
    }
  }
  return [...groups]
    .map(([language, group]) => ({
      language,
      publicRepos: group.publicRepos.sort(
        (a, b) =>
          b.stargazers_count - a.stargazers_count ||
          a.name.localeCompare(b.name)
      ),
      privateCount: group.privateCount,
    }))
    .sort(
      (a, b) =>
        b.publicRepos.length +
        b.privateCount -
        (a.publicRepos.length + a.privateCount) ||
        a.language.localeCompare(b.language)
    );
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
  const publicRepos = repos.filter((repo) => !repo.private);
  const privateCount = repos.length - publicRepos.length;
  const totalStars = publicRepos.reduce(
    (total, repo) => total + repo.stargazers_count,
    0
  );
  const lines = [
    `**${publicRepos.length} public · ${privateCount} private · ${repos.length} total projects · ${totalStars} public stars**`,
    "",
  ];

  for (const { language, publicRepos: languageRepos, privateCount: privateInLanguage } of grouped) {
    lines.push("<details>");
    lines.push(
      `<summary><strong>${escapeHtml(language)}</strong> (${languageRepos.length} public · ${privateInLanguage} private)</summary>`
    );
    lines.push("");
    if (privateInLanguage > 0) {
      lines.push("_Private repository names are not shown._");
      lines.push("");
    }
    for (const repo of languageRepos) {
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

function buildFeaturedSection(repos, projects = FEATURED_PROJECTS) {
  const reposByName = new Map(
    repos
      .filter(
        (repo) =>
          !repo.owner ||
          repo.owner.login.toLowerCase() === USERNAME.toLowerCase()
      )
      .map((repo) => [repo.name.toLowerCase(), repo])
  );
  return projects
    .map((project) => {
      const repo = reposByName.get(project.repo.toLowerCase());
      if (!repo || repo.private) {
        throw new Error(`Featured public repository "${project.repo}" was not found.`);
      }

      const title = project.title || repo.name;
      const description = repo.description?.replace(/\s+/g, " ").trim();
      const stars =
        repo.stargazers_count > 0 ? ` · ★ ${repo.stargazers_count}` : "";
      const modrinthUrl = project.modrinth
        ? `https://modrinth.com/mod/${project.modrinth}`
        : "";
      const details = [
        description ? escapeHtml(description) : "",
        project.modrinth
          ? `<a href="${modrinthUrl}">Modrinth</a>`
          : "",
      ].filter(Boolean);
      const projectCell =
        `<td><strong><a href="${repo.html_url}">${escapeHtml(title)}</a></strong>` +
        `<br><sub>${details.join(" · ")}${escapeHtml(stars)}</sub></td>`;
      const downloadCell = project.modrinth
        ? `<td align="right"><a href="${modrinthUrl}"><img src="https://img.shields.io/modrinth/dt/${encodeURIComponent(project.modrinth)}?label=downloads&logo=modrinth&logoColor=white&color=1bd96a&style=flat-square" alt="Modrinth downloads"></a></td>`
        : '<td colspan="2"></td>';

      return [
        "  <tr>",
        `    <td${project === projects[0] ? ' width="44"' : ""} align="center">` +
          `<img src="./assets/icons/${project.icon}" width="28" height="28" alt="${escapeHtml(project.alt)}"></td>`,
        `    ${projectCell}`,
        `    ${downloadCell}`,
        "  </tr>",
      ].join("\n");
    })
    .join("\n");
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
    if (
      !pullRequest?.number ||
      !["opened", "closed", "reopened"].includes(payload.action)
    ) {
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
    return `${action} [#${pullRequest.number} · ${repository}](https://github.com/${repository}/pull/${pullRequest.number})`;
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
    return `${action} issue [#${issue.number} · ${repository}](https://github.com/${repository}/issues/${issue.number})`;
  }

  if (event.type === "ReleaseEvent" && payload.release?.tag_name) {
    return `Published a release in [${repository}](https://github.com/${repository}/releases/tag/${encodeURIComponent(payload.release.tag_name)})`;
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
  if (!TOKEN) {
    throw new Error(
      "PROFILE_READ_TOKEN is required to include private repository totals."
    );
  }

  let readme = fs.readFileSync(README_PATH, "utf8");
  const [repos, activity] = await Promise.all([
    getAllRepos(),
    getRecentActivity(),
  ]);
  assertPrivateRepositoriesVisible(repos);
  readme = replaceSection(
    readme,
    "featured-work",
    buildFeaturedSection(repos)
  );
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

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  assertPrivateRepositoriesVisible,
  buildFeaturedSection,
  buildSection,
  filterAccessibleRepos,
  formatActivity,
};