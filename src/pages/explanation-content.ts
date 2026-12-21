// Reads the explanation copy (content/<language>/como-funciona.md) at build
// time. It's Markdown, read with `marked`, with a few conventions:
//
//   # Page title
//   ## Block title
//   <!-- fig: string -->                          the block's illustration
//   <!-- live: fft | Veja isso acontecendo ao vivo ↑ -->   optional drawer link
//   <!-- term: period | How long one cycle takes. -->      optional, one per term
//   Paragraphs of text. [text](https://…) links open in another tab, and
//   [text](term:period) opens the term's explanation. A term is defined in the
//   block where it first appears, and is marked there only once.
//
// The copy is written by us, so the HTML that Markdown allows in it is trusted.

import { Marked, type Token, type Tokens } from "marked";
import { type FigureId, isFigureId } from "../explanation/figures";
import { type AlgorithmTab, isAlgorithmTab } from "../tuner/settings";

export interface ExplanationBlock {
  title: string;
  figure: FigureId;
  /** A link that opens the drawer on `tab`, to see the block's idea live. */
  liveLink: { tab: AlgorithmTab; text: string } | null;
  /** Words in the paragraphs that open a short explanation, the first time they appear. */
  terms: { key: string; definition: string }[];
  /** Each paragraph as inline HTML. */
  paragraphs: string[];
}

export interface Explanation {
  title: string;
  blocks: ExplanationBlock[];
}

const FIGURE_COMMENT = /<!--\s*fig:\s*(\S+)\s*-->/;
const LIVE_LINK_COMMENT = /<!--\s*live:\s*(\S+)\s*\|\s*(.+?)\s*-->/;
const TERM_COMMENT = /<!--\s*term:\s*([a-z0-9-]+)\s*\|\s*([\s\S]+?)\s*-->/g;

const TERM_LINK_PREFIX = "term:";
const EXTERNAL_LINK_PREFIX = "https://";
const PAGE_TITLE_DEPTH = 1;
const BLOCK_TITLE_DEPTH = 2;

/** The id of the popover that explains a term. */
export function termTipId(termKey: string): string {
  return `term-tip-${termKey}`;
}

const markdown = new Marked({
  renderer: {
    link({ href, tokens }) {
      const linkText = this.parser.parseInline(tokens);
      if (href.startsWith(TERM_LINK_PREFIX)) {
        const termKey = href.slice(TERM_LINK_PREFIX.length);
        return `<button class="glossary-term" type="button" popovertarget="${termTipId(termKey)}">${linkText}</button>`;
      }
      if (!href.startsWith(EXTERNAL_LINK_PREFIX))
        throw new Error(`Links in the copy must be https or term: links, got ${href}`);
      return `<a class="external-link" href="${href}" target="_blank" rel="noopener noreferrer">${linkText}<span aria-hidden="true"> ↗</span></a>`;
    },
  },
});

export function parseExplanation(source: string): Explanation {
  let title: string | undefined;
  const blockDrafts: BlockDraft[] = [];
  let currentDraft: BlockDraft | undefined;

  for (const token of markdown.lexer(source)) {
    if (token.type === "heading" && token.depth === PAGE_TITLE_DEPTH) {
      title = token.text.trim();
    } else if (token.type === "heading" && token.depth === BLOCK_TITLE_DEPTH) {
      currentDraft = { title: token.text.trim(), comments: "", paragraphs: [] };
      blockDrafts.push(currentDraft);
    } else if (!currentDraft || token.type === "space") {
      // Everything before the first "## " is the title and the format notes.
    } else if (token.type === "html") {
      currentDraft.comments += token.raw;
    } else if (isParagraph(token)) {
      currentDraft.paragraphs.push(token);
    } else {
      throw new Error(`Explanation copy supports headings, comments and paragraphs, got a ${token.type}`);
    }
  }

  if (!title) throw new Error("Explanation copy needs a '# title' line");
  if (blockDrafts.length === 0) throw new Error("Explanation copy has no '## ' blocks");

  const blocks = blockDrafts.map(buildBlock);
  const termKeys = blocks.flatMap((block) => block.terms.map((term) => term.key));
  const repeatedKey = termKeys.find((key, index) => termKeys.indexOf(key) !== index);
  if (repeatedKey)
    throw new Error(`Term "${repeatedKey}" is defined in more than one block; only its first appearance gets one`);
  return { title, blocks };
}

function isParagraph(token: Token): token is Tokens.Paragraph {
  return token.type === "paragraph";
}

/** A block as read from the Markdown, before its comments are understood. */
interface BlockDraft {
  title: string;
  /** The HTML comments of the block, one after the other. */
  comments: string;
  paragraphs: Tokens.Paragraph[];
}

function buildBlock({ title, comments, paragraphs }: BlockDraft): ExplanationBlock {
  const figure = FIGURE_COMMENT.exec(comments)?.[1];
  if (!isFigureId(figure)) throw new Error(`Block "${title}" needs a known '<!-- fig: … -->', got ${figure}`);

  const liveMatch = LIVE_LINK_COMMENT.exec(comments);
  const [, liveTab, liveText = ""] = liveMatch ?? [];
  if (liveMatch && !isAlgorithmTab(liveTab)) throw new Error(`Block "${title}" links to an unknown tab: ${liveTab}`);
  const liveLink = isAlgorithmTab(liveTab) ? { tab: liveTab, text: liveText } : null;

  const terms = [...comments.matchAll(TERM_COMMENT)].map(([, key = "", definition = ""]) => ({
    key,
    definition: definition.replace(/\s+/g, " "),
  }));
  if (paragraphs.length === 0) throw new Error(`Block "${title}" has no text`);
  checkTermsMatchReferences(title, terms, paragraphs);

  const paragraphsHtml = paragraphs.map((paragraph) => markdown.parseInline(paragraph.text, { async: false }));
  return { title, figure, liveLink, terms, paragraphs: paragraphsHtml };
}

/** Each term defined in a block must be marked exactly once in its text, and nothing else may be. */
function checkTermsMatchReferences(blockTitle: string, terms: { key: string }[], paragraphs: Tokens.Paragraph[]) {
  const referencedKeys: string[] = [];
  markdown.walkTokens(paragraphs, (token: Token) => {
    if (token.type === "link" && token.href.startsWith(TERM_LINK_PREFIX)) {
      referencedKeys.push(token.href.slice(TERM_LINK_PREFIX.length));
    }
  });

  for (const key of referencedKeys) {
    if (!terms.some((term) => term.key === key))
      throw new Error(`Block "${blockTitle}" marks the undefined term "${key}"`);
    if (referencedKeys.indexOf(key) !== referencedKeys.lastIndexOf(key)) {
      throw new Error(
        `Block "${blockTitle}" marks the term "${key}" more than once; only the first appearance gets marked`,
      );
    }
  }
  for (const { key } of terms) {
    if (!referencedKeys.includes(key))
      throw new Error(`Block "${blockTitle}" defines the term "${key}" but never marks it`);
  }
}
