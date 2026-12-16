// What a chat writes for one activity, under "A shorter wait. Less of your chat limit used.": the two counts
// on the build page (missing-elements.github.io/h5p/build/#cost, read 2026-12-11), made there on
// its sample, a course presentation of six slides, as JSON on one line. A token is taken as four
// characters, as there, and said to the nearest ten.
const written = [
  { name: "Asked plainly", characters: 22701 },
  { name: "With EmbedMy Lesson", characters: 6907, ours: true },
].map((row) => ({ ...row, tokens: Math.round(row.characters / 40) * 10 }));
const most = Math.max(...written.map((row) => row.tokens));

// How many H5P content types the app knows, as its listing says (plugin/plugin.json).
const count = 55;

// The home page's own lists.
export default {
  // The count of content types, and h5p.org's page of them, which says what each does: in the
  // first screen and over the names under "What you can make".
  types: { count, href: "https://h5p.org/content-types-and-applications" },
  // Where the app stands, under "Roadmap": a row for each thing it does or will do, in the order
  // shown. `status` is one of `states`: `available` in the app as it is today, `progress` being
  // built, `planned` not begun. `paid: true` would mark what will cost money; no row has it for now. No row has a date: a plan
  // changes. The SCORM package and the one HTML file were asked for by a reader (2026-12-14).
  roadmap: {
    states: { available: "Available", progress: "In progress", planned: "Planned" },
    items: [
      { name: `Make an activity in your chat, from ${count} content types`, status: "available" },
      { name: "Play it in the reply and download its .h5p file", status: "available" },
      { name: "Change an .h5p file you already have", status: "available" },
      { name: "Download a SCORM package for an LMS", status: "planned" },
      { name: "Save one HTML file to share with learners, with no LMS", status: "planned" },
      { name: "Edit an activity by hand in its card", status: "planned" },
    ],
  },
  // What EmbedMy Lesson makes, under "What you can make": six of its content types, each with a
  // request that makes one, what it is in a line, and the drawing of its card
  // (_includes/art/<art>.svg) in one of the logo's four colours (`hue`: site.css's --hue-*). The
  // requests are the app's own examples and test cases (plugin/plugin.json), so each has made what
  // is drawn under it. The course presentation's request was a test case until 1.1.0, where the
  // test case for h5p_edit took its place.
  activities: [
    {
      name: "Question Set",
      art: "quiz",
      hue: "blue",
      text: "A quiz: questions one to a screen, with a score at the end.",
      prompt: "Make a question set with five multiple choice questions about the water cycle.",
    },
    {
      name: "Interactive Video",
      art: "video",
      hue: "violet",
      // The chat is told the video's length and what it says: asked for a little-known YouTube
      // video without them, Claude made nothing and asked for both (four chats in two models,
      // 2026-12-11). The request below gives the length alone, which is enough for a clip the
      // chat knows.
      text: "Your video, or one on YouTube or Vimeo, paused for questions. The chat does not watch it, so say how long it is and what it says.",
      prompt: "Make an Interactive Video from https://www.youtube.com/watch?v=jNQXAC9IVRw, which is 19 seconds long, with two True/False questions inside it.",
    },
    {
      name: "Course Presentation",
      art: "slides",
      hue: "amber",
      text: "Slides of text and pictures with questions on them, and a score on the last slide.",
      prompt: "Make a course presentation of three slides about the solar system: a title slide, a slide of facts, and a slide with one multiple choice question.",
    },
    {
      name: "Branching Scenario",
      art: "branching",
      hue: "teal",
      text: "A story where each choice leads somewhere else, for practising decisions.",
      prompt: "Make a branching scenario where new shop staff handle a return without a receipt.",
    },
    {
      name: "Dialog Cards",
      art: "cards",
      hue: "amber",
      text: "Cards to turn over: a term on one side, what it means on the other.",
      prompt: "Make dialog cards for these terms: photosynthesis, chlorophyll, stomata, glucose.",
    },
    {
      name: "Fill in the Blanks",
      art: "blanks",
      hue: "teal",
      text: "Your own text with words left out for the learner to type.",
      prompt: "Make a fill in the blanks exercise from this text: Plants make glucose from carbon dioxide and water, using light. The process is called photosynthesis and happens in the chloroplasts.",
    },
  ],
  // The counts as the page shows them: each row's bar is as long as its tokens are of the larger
  // count (`share`, of 1), and `built` is the part of the larger that the chat does not write,
  // in percent.
  cost: {
    rows: written.map((row) => ({
      ...row,
      shown: row.tokens.toLocaleString("en-US"),
      charactersShown: row.characters.toLocaleString("en-US"),
      share: Number((row.tokens / most).toFixed(4)),
    })),
    built: Math.round((1 - Math.min(...written.map((row) => row.characters)) / Math.max(...written.map((row) => row.characters))) * 100),
  },
  // More of the content types it knows, by H5P's own names for them
  // (h5p.org/content-types-and-applications, read 2026-12-10): each has a reference in h5p-author
  // (references/types), which the app's server carries. `library` is the type's H5P library, and
  // the name of its icon in assets/types (NOTICE.txt there says where the icons are from).
  moreTypes: [
    { name: "Multiple Choice", library: "H5P.MultiChoice" },
    { name: "True/False Question", library: "H5P.TrueFalse" },
    { name: "Drag the Words", library: "H5P.DragText" },
    { name: "Mark the Words", library: "H5P.MarkTheWords" },
    { name: "Drag and Drop", library: "H5P.DragQuestion" },
    { name: "Single Choice Set", library: "H5P.SingleChoiceSet" },
    { name: "Summary", library: "H5P.Summary" },
    { name: "Essay", library: "H5P.Essay" },
    { name: "Dictation", library: "H5P.Dictation" },
    { name: "Image Hotspots", library: "H5P.ImageHotspots" },
    { name: "Find the Hotspot", library: "H5P.ImageHotspotQuestion" },
    { name: "Image pairing", library: "H5P.ImagePair" },
    { name: "Image Sequencing", library: "H5P.ImageSequencing" },
    { name: "Memory Game", library: "H5P.MemoryGame" },
    { name: "Sort the Paragraphs", library: "H5P.SortParagraphs" },
    { name: "Timeline", library: "H5P.Timeline" },
    { name: "Accordion", library: "H5P.Accordion" },
    { name: "Interactive Book", library: "H5P.InteractiveBook" },
    { name: "Game Map", library: "H5P.GameMap" },
    { name: "Questionnaire", library: "H5P.Questionnaire" },
  ],
};
