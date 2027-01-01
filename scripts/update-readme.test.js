const test = require("node:test");
const assert = require("node:assert/strict");
const {
  assertPrivateRepositoriesVisible,
  buildFeaturedSection,
  buildSection,
  filterAccessibleRepos,
  formatActivity,
} = require("./update-readme");

test("repository index includes accessible forks and collaborators, but not the profile repository", () => {
  const repos = filterAccessibleRepos([
    {
      full_name: "tech-anupam/tech-anupam",
      private: false,
    },
    {
      full_name: "someone-else/shared-project",
      private: false,
      fork: false,
    },
    {
      full_name: "tech-anupam/project-fork",
      private: false,
      fork: true,
    },
  ]);

  assert.deepEqual(
    repos.map((repo) => repo.full_name),
    ["someone-else/shared-project", "tech-anupam/project-fork"]
  );
});

test("README generation fails rather than publishing a zero private count", () => {
  assert.throws(
    () => assertPrivateRepositoriesVisible([{ private: false }]),
    /PROFILE_READ_TOKEN cannot see any private repositories/
  );
  assert.doesNotThrow(() =>
    assertPrivateRepositoriesVisible([{ private: true }])
  );
});

test("private repositories are counted by language without exposing details", () => {
  const section = buildSection([
    {
      name: "public-tool",
      private: false,
      language: "TypeScript",
      html_url: "https://github.com/tech-anupam/public-tool",
      description: "A public tool",
      stargazers_count: 2,
    },
    {
      name: "private-tool",
      private: true,
      language: "TypeScript",
      html_url: "https://github.com/tech-anupam/private-tool",
      description: "A confidential project",
      stargazers_count: 0,
    },
    {
      name: "private-service",
      private: true,
      language: "Go",
      html_url: "https://github.com/tech-anupam/private-service",
      description: "Another confidential project",
      stargazers_count: 0,
    },
  ]);

  assert.match(section, /\*\*1 public · 2 private · 3 total projects · 2 public stars\*\*/);
  assert.match(section, /TypeScript<\/strong> \(1 public · 1 private\)/);
  assert.match(section, /Go<\/strong> \(0 public · 1 private\)/);
  assert.match(section, /\[public-tool\]\(https:\/\/github\.com\/tech-anupam\/public-tool\)/);
  assert.doesNotMatch(section, /private-tool|private-service|confidential project/);
});

test("pull request activity links use the event repository and PR number", () => {
  const activity = formatActivity({
    type: "PullRequestEvent",
    repo: { name: "tech-anupam/sample" },
    payload: {
      action: "opened",
      pull_request: { number: 12 },
    },
  });

  assert.equal(
    activity,
    "Opened [#12 · tech-anupam/sample](https://github.com/tech-anupam/sample/pull/12)"
  );
});

test("featured work refreshes repository details, stars, and Modrinth downloads", () => {
  const section = buildFeaturedSection(
    [
      {
        name: "G1axSpearOptimizer",
        private: false,
        owner: { login: "someone-else" },
        html_url: "https://github.com/someone-else/G1axSpearOptimizer",
        description: "A different project",
        stargazers_count: 100,
      },
      {
        name: "G1axSpearOptimizer",
        private: false,
        owner: { login: "tech-anupam" },
        html_url: "https://github.com/tech-anupam/G1axSpearOptimizer",
        description: "Spear <combat> optimizer",
        stargazers_count: 4,
      },
    ],
    [
      {
        repo: "G1axSpearOptimizer",
        icon: "crystal.svg",
        alt: "Minecraft mod",
        modrinth: "g1axspearoptimizer",
      },
    ]
  );

  assert.match(section, /Spear &lt;combat&gt; optimizer/);
  assert.match(section, /★ 4/);
  assert.match(section, /modrinth\.com\/mod\/g1axspearoptimizer/);
  assert.match(section, /img\.shields\.io\/modrinth\/dt\/g1axspearoptimizer/);
});
