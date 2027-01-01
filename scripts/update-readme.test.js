const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildFeaturedSection,
  buildSection,
  formatActivity,
} = require("./update-readme");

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
