// The home page's own lists.
export default {
  // What EmbedMy Lesson makes, under "What you can make": six of its content types, each with a
  // request that makes one, what it is in a line, and the drawing of its card
  // (_includes/art/<art>.svg) in one of the logo's four colours (`hue`: site.css's --hue-*). The
  // requests are the app's own examples and test cases (plugin/plugin.json), so each has made
  // what is drawn under it.
  activities: [
    {
      name: "Question Set",
      art: "quiz",
      hue: "blue",
      text: "A run of questions, one to a screen, with a score at the end.",
      prompt: "Make a question set with five multiple choice questions about the water cycle.",
    },
    {
      name: "Interactive Video",
      art: "video",
      hue: "violet",
      text: "Your video, or one on YouTube or Vimeo, paused for questions at the times you give.",
      prompt: "Make an Interactive Video from https://www.youtube.com/watch?v=jNQXAC9IVRw, which is 19 seconds long, with two True/False questions inside it.",
    },
    {
      name: "Course Presentation",
      art: "slides",
      hue: "amber",
      text: "Slides of text and pictures with questions on them, and the score on a last slide.",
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
  // More of the content types it knows, by H5P's own names for them
  // (h5p.org/content-types-and-applications, read 2026-12-10): each has a reference in h5p-author
  // (references/types), which the app's server carries.
  moreTypes: [
    "Multiple Choice",
    "True/False Question",
    "Drag the Words",
    "Mark the Words",
    "Drag and Drop",
    "Single Choice Set",
    "Summary",
    "Essay",
    "Dictation",
    "Image Hotspots",
    "Find the Hotspot",
    "Image pairing",
    "Image Sequencing",
    "Memory Game",
    "Sort the Paragraphs",
    "Timeline",
    "Accordion",
    "Interactive Book",
    "Game Map",
    "Questionnaire",
  ],
};
