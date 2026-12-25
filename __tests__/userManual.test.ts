/**
 * The user manual names what stands on the screen (sadhana
 * `shared/user-manual-rules.md`, section 11). Every name written bold in
 * `docs/user-manual/*.md` must be a label's default text or a text written in
 * the source of a screen, letter for letter. When a screen or a label changes,
 * change the manual in the same pull request; never add an exception here.
 */
import ts from 'typescript';

import { FALLBACK_LABELS } from '../src/labels/fallbackLabels';

// No Node typings in this RN project, so the built-in comes via Jest. Jest runs
// from the repo root.
const fs = jest.requireActual('fs') as {
  existsSync(path: string): boolean;
  readdirSync(dir: string, opts: { withFileTypes: true }): { name: string; isDirectory(): boolean }[];
  readFileSync(file: string, enc: 'utf8'): string;
};

const MANUAL = 'docs/user-manual';

/** Attributes and options whose text a person sees or hears. */
const TEXT_ATTRIBUTES = new Set(['accessibilityLabel', 'label', 'placeholder', 'tabBarLabel', 'text', 'title']);

type Manual = Record<string, string>;

function readManual(): Manual {
  const files = fs.existsSync(MANUAL) ? fs.readdirSync(MANUAL, { withFileTypes: true }) : [];
  return Object.fromEntries(
    files
      .filter(entry => entry.name.endsWith('.md'))
      .map(entry => [entry.name, fs.readFileSync(`${MANUAL}/${entry.name}`, 'utf8')]),
  );
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(path);
    }
    return /\.tsx$/.test(entry.name) && !/\.test\.tsx$/.test(entry.name) ? [path] : [];
  });
}

/** The texts written in one screen file: text between tags, and the values of the attributes above. */
function screenTexts(file: string, source: string): string[] {
  const texts: string[] = [];
  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) {
      texts.push(node.text);
    } else if (
      (ts.isJsxAttribute(node) || ts.isPropertyAssignment(node)) &&
      node.initializer &&
      ts.isStringLiteral(node.initializer) &&
      TEXT_ATTRIBUTES.has(node.name.getText())
    ) {
      texts.push(node.initializer.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return texts;
}

const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();

function namesOnScreen(): Set<string> {
  const written = sourceFiles('src').flatMap(file => screenTexts(file, fs.readFileSync(file, 'utf8')));
  return new Set([...Object.values(FALLBACK_LABELS), ...written].map(clean).filter(Boolean));
}

function boldNames(markdown: string): string[] {
  return [...markdown.matchAll(/\*\*(.+?)\*\*/gs)].map(match => clean(match[1]));
}

/** "file: name" for every bold name that is on no screen. */
function unknownNames(manual: Manual, known: Set<string>): string[] {
  return Object.entries(manual).flatMap(([file, text]) =>
    boldNames(text)
      .filter(name => !known.has(name))
      .map(name => `${file}: ${name}`),
  );
}

describe('user manual', () => {
  const manual = readManual();
  const parts = Object.keys(manual).filter(name => name !== 'README.md');
  const known = namesOnScreen();

  it('has parts, and the README names every one', () => {
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.filter(part => !(manual['README.md'] ?? '').includes(`](${part})`))).toEqual([]);
  });

  it('has bold names in every part, and each one stands on a screen', () => {
    expect(parts.filter(part => boldNames(manual[part]).length === 0)).toEqual([]);
    expect(unknownNames(manual, known)).toEqual([]);
  });

  it('finds a bold name that is on no screen', () => {
    expect(unknownNames({ 'a.md': 'Tap **Sign In**, then **Sign Inn**.' }, known)).toEqual(['a.md: Sign Inn']);
  });

  it('has only links that lead somewhere', () => {
    const anchors = (text: string): string[] =>
      [...text.matchAll(/^#+ (.+)$/gm)].map(match =>
        match[1]
          .toLowerCase()
          .replace(/[^\p{L}\p{N} -]/gu, '')
          .replace(/ /g, '-'),
      );
    const broken = Object.entries(manual).flatMap(([file, text]) =>
      [...text.matchAll(/\]\(([^)#]*)(?:#([^)]*))?\)/g)]
        .filter(([, target, anchor]) => {
          const linked = manual[target || file];
          return linked === undefined || (anchor !== undefined && !anchors(linked).includes(anchor));
        })
        .map(match => `${file}: ${match[0]}`),
    );
    expect(broken).toEqual([]);
  });
});
