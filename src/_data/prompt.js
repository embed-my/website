// The message the prompt page (/prompt/) writes for a chat that takes no connector, such as
// Microsoft 365 Copilot: what to write, how to answer, and the shape of a quiz's source, as
// h5p_types gives it for H5P.QuestionSet, H5P.MultiChoice and H5P.TrueFalse. The visitor's text
// goes under its last line. `{count}` is the number of questions the visitor chose.
//
// Sent with no text, Copilot drafted an agent in place of a quiz (website#83): hence the first
// paragraph. The example is checked against the pinned h5p-mcp-app by
// worker/tests/prompt.test.ts, so a release that changes a field fails there. What a chat copies
// from it word for word, it copies into every quiz: its feedback says nothing of rivers alone.
// It names no message for the end of the quiz: Question Set 1.21 shows a learner the score only.
const quiz = `Do this now, in this chat: write an interactive quiz in the H5P format, from the text at the end of this message. Do not create an agent, a skill or a file. If no text follows, ask me for it and do nothing else.

What to write
- {count} questions: multiple choice with three or four answers and one right answer, and one or two true/false statements among them.
- Use only what the text says. Add no facts of your own.
- If the text holds too little for that many questions, write fewer. Never ask the same thing twice.
- Wrong answers that a learner who has not understood would pick: plausible, and about as long as the right one.
- Feedback for every answer, wrong ones especially: one sentence that says why.
- Plain words, short sentences, one idea per question.
- Write in the language of the text.

How to answer
- Answer with one JSON code block and no other text. It must be valid JSON: double quotes, no comments, no trailing commas.
- If I ask for a change, or paste problems back to you, fix every one of them and write the whole JSON again.

The JSON's shape. Keep every field name as it is here, and change the values:

\`\`\`json
{
  "type": "H5P.QuestionSet",
  "title": "Rivers of Europe",
  "language": "en",
  "license": "U",
  "authors": [{ "name": "Unknown", "role": "Author" }],
  "params": {
    "passPercentage": 60,
    "questions": [
      {
        "library": "H5P.MultiChoice",
        "metadata": { "title": "The longest river" },
        "params": {
          "question": "Which river is the longest in Europe?",
          "answers": [
            { "text": "Volga", "correct": true, "tipsAndFeedback": { "chosenFeedback": "Right: about 3,530 km." } },
            { "text": "Danube", "correct": false, "tipsAndFeedback": { "chosenFeedback": "The Danube is second, about 2,850 km." } },
            { "text": "Rhine", "correct": false, "tipsAndFeedback": { "chosenFeedback": "The Rhine is about 1,230 km." } }
          ],
          "behaviour": { "type": "single" }
        }
      },
      {
        "library": "H5P.TrueFalse",
        "metadata": { "title": "The Danube's capitals" },
        "params": {
          "question": "The Danube flows through four capital cities.",
          "correct": "true",
          "behaviour": {
            "feedbackOnCorrect": "Yes: Vienna, Bratislava, Budapest and Belgrade.",
            "feedbackOnWrong": "No: it flows through Vienna, Bratislava, Budapest and Belgrade."
          }
        }
      }
    ]
  }
}
\`\`\`

Rules of the shape
- "title" is the quiz's name. "language" is the tag of the language you write in, such as "en" or "de".
- "authors": my name if I give it, else "Unknown", always with "role": "Author". "license": "U" unless I name a licence.
- Every question has a short "metadata" "title": the result page lists the questions by it.
- Multiple choice: "library" is "H5P.MultiChoice"; exactly one answer has "correct": true; "behaviour" is { "type": "single" }. The answers are shuffled when played: write no answer like "all of the above".
- True/false: "library" is "H5P.TrueFalse"; the question is a statement, not a question; "correct" is the text "true" or "false", in quotes.
- "passPercentage" is the pass mark, a whole number from 0 to 100.
- Plain text only: no HTML and no Markdown. Write < > & as they are.
- Add no field that is not in the shape above.

The text:`;

// A text to try the page with, for a visitor who has none at hand.
const example = `The water cycle

Water on Earth is always moving. The sun warms the water in seas, lakes and rivers, and some of it turns into water vapour, a gas that rises into the air. This is called evaporation. Plants give off water vapour too, through their leaves: this is called transpiration.

High in the air it is colder. There the vapour cools and turns back into tiny drops of water, which gather as clouds. This is called condensation. When the drops grow heavy they fall as rain, snow or hail: this is called precipitation.

Some of the water that falls runs over the ground into streams and rivers, and back to the sea. Some sinks into the ground and becomes groundwater. Then the cycle begins again. No water is made or lost in it: it only changes its form and its place.`;

export default {
  quiz,
  example,
  // How many questions the page offers, and the number it starts with.
  counts: [3, 5, 8, 10],
  count: 5,
};
