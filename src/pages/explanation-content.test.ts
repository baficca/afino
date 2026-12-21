import { describe, expect, it } from "vitest";
import englishCopy from "../../content/en/como-funciona.md?raw";
import portugueseCopy from "../../content/pt/como-funciona.md?raw";
import { FIGURE_IDS } from "../explanation/figures";
import { LANGUAGES, type Language } from "../i18n/language";
import { parseExplanation, termTipId } from "./explanation-content";

const COPY_BY_LANGUAGE: Record<Language, string> = { pt: portugueseCopy, en: englishCopy };

const SAMPLE_COPY = `# How it works

<!-- format notes, ignored -->

## First block

<!-- fig: string -->

A first paragraph
over two lines.

A second paragraph.

## Second block

<!-- fig: fft -->
<!-- live: fft | See it live ↑ -->

Only text.
`;

describe("parseExplanation", () => {
  it("reads the title, blocks, figures, live links, and paragraphs", () => {
    expect(parseExplanation(SAMPLE_COPY)).toEqual({
      title: "How it works",
      blocks: [
        {
          title: "First block",
          figure: "string",
          liveLink: null,
          terms: [],
          paragraphs: ["A first paragraph\nover two lines.", "A second paragraph."],
        },
        {
          title: "Second block",
          figure: "fft",
          liveLink: { tab: "fft", text: "See it live ↑" },
          terms: [],
          paragraphs: ["Only text."],
        },
      ],
    });
  });

  it("reads the terms defined in a block", () => {
    const copy = `# T

## B

<!-- fig: fft -->

<!-- term: period | How long
   one cycle takes. -->

The [period](term:period) is short.`;
    const [block] = parseExplanation(copy).blocks;
    expect(block?.terms).toEqual([{ key: "period", definition: "How long one cycle takes." }]);
    expect(block?.paragraphs).toEqual([
      `The <button class="glossary-term" type="button" popovertarget="${termTipId("period")}">period</button> is short.`,
    ]);
  });

  it("turns a link into an anchor that opens in a new tab, with an arrow", () => {
    const [block] = parseExplanation(
      "# T\n\n## B\n\n<!-- fig: fft -->\n\nRead [the paper](https://example.org/paper) first.",
    ).blocks;
    expect(block?.paragraphs).toEqual([
      'Read <a class="external-link" href="https://example.org/paper" target="_blank" rel="noopener noreferrer">the paper<span aria-hidden="true"> ↗</span></a> first.',
    ]);
  });

  it("rejects links that are neither https nor terms", () => {
    expect(() => parseExplanation("# T\n\n## B\n\n<!-- fig: fft -->\n\n[click](javascript:alert(1))")).toThrow(/https/);
  });

  it("rejects terms that aren't defined, aren't marked, or are marked more than once", () => {
    const withBlock = (body: string) => `# T\n## B\n<!-- fig: fft -->\n${body}`;
    expect(() => parseExplanation(withBlock("A [period](term:period)."))).toThrow(/undefined term/);
    expect(() => parseExplanation(withBlock("<!-- term: period | x -->\nNo mark."))).toThrow(/never marks/);
    expect(() =>
      parseExplanation(withBlock("<!-- term: period | x -->\n[Period](term:period) and [period](term:period).")),
    ).toThrow(/more than once/);
  });

  it("rejects a term defined in two blocks, since only its first appearance gets one", () => {
    const block = (title: string) =>
      `## ${title}\n<!-- fig: fft -->\n<!-- term: period | x -->\nThe [period](term:period).\n`;
    expect(() => parseExplanation(`# T\n${block("One")}${block("Two")}`)).toThrow(/more than one block/);
  });

  it("rejects an unknown figure or drawer tab", () => {
    expect(() => parseExplanation("# T\n## B\n<!-- fig: nope -->\nText")).toThrow(/fig/);
    expect(() => parseExplanation("# T\n## B\n<!-- fig: fft -->\n<!-- live: nope | Link -->\nText")).toThrow(/tab/);
  });

  it.each(LANGUAGES)("parses the %s copy with every figure once, in order", (language) => {
    const explanation = parseExplanation(COPY_BY_LANGUAGE[language]);
    expect(explanation.blocks.map((block) => block.figure)).toEqual([...FIGURE_IDS]);
  });
});
