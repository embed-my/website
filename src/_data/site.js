// The address the project answers at: the one h5p-toolkit's code of conduct and security
// policy give, and the organization's on GitHub.
const contact = "alekswebnet@proton.me";
// EmbedMy Lesson's page in ChatGPT, which lists it since 2026-12-10: the app is added from there.
const chatgpt = "https://chatgpt.com/plugins/plugin_asdk_app_6b169c1925188191a988533a39b4f51e";

export default {
  name: "Embed My",
  // Where to reach the project: the privacy, terms and support pages give it.
  contact,
  // Embed My is an organisation on GitHub, not a company: the person who runs it is the one the
  // privacy and terms pages name as responsible (the owner, 2026-11-24). No postal address.
  operator: "Oleksandr Shevchuk",
  // The app, as the privacy, terms and support pages name it, the address of its server
  // (worker/): the connector a chat app adds at https://mcp.embed-my.org/mcp, and its feedback
  // form, which that server serves and mails to `contact`.
  app: { name: "EmbedMy Lesson", server: "mcp.embed-my.org", url: "https://mcp.embed-my.org/mcp", feedback: "https://mcp.embed-my.org/feedback/", chatgpt },
  // When the privacy page and the terms page each last changed what they say: the date they show.
  legalUpdated: { privacy: "10 December 2026", terms: "3 December 2026" },
  // What the site is, in a line: under the name in the top bar.
  tagline: "Authoring learning activities",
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
      description: "Describe a lesson in your chat app and get an H5P activity, from a quiz to a branching scenario: play it in the reply or in your browser, and download a .h5p file for Moodle or any other H5P site.",
      links: [
        { text: "Add in ChatGPT", href: chatgpt },
        { text: "Support", href: "/support/" },
        { text: "Privacy", href: "/privacy/" },
        { text: "Terms", href: "/terms/" },
      ],
    },
  ],
  // The player the apps are built on, on the home page and in the footer.
  player: {
    name: "H5P Offline Player",
    package: "@missing-elements/h5p-offline-player",
    description: "Plays .h5p files from your own URLs or from disk with no H5P server, offline too, and reports results as xAPI, cmi5 or SCORM.",
    links: [
      { text: "Demo", href: "https://h5p-offline-player.vercel.app/" },
      { text: "GitHub", href: "https://github.com/missing-elements/h5p-toolkit" },
      { text: "npm", href: "https://www.npmjs.com/package/@missing-elements/h5p-offline-player" },
    ],
  },
};
