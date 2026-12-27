// The address the project answers at: the one h5p-toolkit's code of conduct and security
// policy give, and the organization's on GitHub.
const contact = "alekswebnet@proton.me";
// EmbedMy Lesson's page in ChatGPT, which lists it since 2026-12-10: the app is added from there.
const chatgpt = "https://chatgpt.com/plugins/plugin_asdk_app_6b169c1925188191a988533a39b4f51e";
// H5P Toolkit's repository, Missing Elements': what the apps are built on, and where a star goes.
const toolkit = "https://github.com/missing-elements/h5p-toolkit";
// MCP Apps, the open standard the card in a chat's reply is built on: its own page on it.
const standard = "https://modelcontextprotocol.io/extensions/apps/overview";

export default {
  name: "Embed My",
  // Where to reach the project: the privacy, terms and support pages give it.
  contact,
  // Embed My is an organisation on GitHub, not a company: the person who runs it is the one the
  // privacy and terms pages name as responsible (the owner, 2026-11-24). No postal address.
  operator: "Oleksandr Shevchuk",
  // The app, as the privacy, terms and support pages name it, the address of its server
  // (worker/): the connector a chat app adds at https://mcp.embed-my.org/mcp, its build page, where
  // a chat that draws no card sends its source, and its feedback form, which that server serves
  // and mails to `contact`.
  app: { name: "EmbedMy Lesson", server: "mcp.embed-my.org", url: "https://mcp.embed-my.org/mcp", build: "https://mcp.embed-my.org/h5p/build/", feedback: "https://mcp.embed-my.org/feedback/", chatgpt },
  // When the privacy page and the terms page each last changed what they say: the date they show.
  legalUpdated: { privacy: "27 December 2026", terms: "17 December 2026" },
  // What the site is, in a line: under the name in the top bar. It is the app's line in ChatGPT's
  // listing (plugin/plugin.json, shortDescription), with "your AI" added for a reader who is not
  // in a chat as they read it.
  tagline: "Playable H5P lessons in your AI chat",
  url: "https://embed-my.org",
  github: "https://github.com/embed-my",
  // The organization's discussions on GitHub, open since 2026-12-10: questions and what people made.
  discussions: "https://github.com/orgs/embed-my/discussions",
  // Where to give to the project's development: the footer.
  support: "https://donatello.to/OleksandrShevchuk",
  // Where the guides and the h5p-author skill stay: missing-elements.github.io.
  guides: "https://missing-elements.github.io",
  // The apps on the home page and in the footer. `href` is an app's listing, once it has one for
  // every chat: its name links there; until then the footer points to its card. One chat's
  // listing, as ChatGPT's, is among the card's links.
  apps: [
    {
      name: "EmbedMy Lesson",
      href: null,
      // The card has played in ChatGPT, Claude and Grok (2026-11-25; Claude in the card itself 2026-12-02).
      kind: "Connector for chat apps",
      description: "Describe a lesson in your chat app and get an H5P activity, from a quiz to a branching scenario: play it in the reply or in your browser, and download a .h5p file for Moodle or any other H5P site. It also changes an .h5p file you already have.",
      links: [
        { text: "Add to ChatGPT", href: chatgpt },
        { text: "Support", href: "/support/" },
        { text: "Privacy", href: "/privacy/" },
        { text: "Terms", href: "/terms/" },
      ],
    },
  ],
  // What the apps are built on, on the home page and in the footer: H5P Toolkit, of which the
  // player is one part. `parts` are the ones EmbedMy Lesson runs on, in the order a request
  // meets them: the app's server (worker/package.json) installs h5p-mcp-app, h5p-author and
  // h5p-libraries, and h5p-mcp-app carries the player. What each does is the toolkit's README's
  // account of it, in short (read 2026-12-11); `folder` is its place under packages/ there.
  // `more` is the rest of the toolkit, in a line.
  toolkit: {
    name: "H5P Toolkit",
    href: toolkit,
    // The standard the app's card is built on, named on the home page beside the toolkit.
    standard: { name: "MCP Apps", href: standard },
    description: "Plays, builds, checks and packages H5P content in your browser, with no H5P server.",
    parts: [
      { name: "h5p-mcp-app", folder: "mcp-app", does: "The server a chat app connects to. It plays an activity in the chat's reply, as an MCP App." },
      { name: "h5p-author", folder: "author", does: "Builds a .h5p file from the short source a chat writes." },
      { name: "h5p-offline-player", folder: "player", does: "Plays a .h5p file from a URL or from disk, offline too.", demo: "https://h5p-offline-player.vercel.app/" },
      { name: "h5p-libraries", folder: "libraries", does: "The libraries of every content type the H5P hub serves." },
    ],
    more: "Also in it: a check that a package plays before it is handed over, SCORM and cmi5 packages for an LMS, and a preview for VS Code.",
    links: [
      { text: "GitHub", href: toolkit },
      { text: "Player demo", href: "https://h5p-offline-player.vercel.app/" },
      { text: "Player on npm", href: "https://www.npmjs.com/package/@missing-elements/h5p-offline-player" },
    ],
  },
};
