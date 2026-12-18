import { CodeSnippet } from '../data/code-snippets';

const FONT = '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

const COLORS = {
  panel: 'rgba(9, 27, 42, 0.94)',
  bar: 'rgba(16, 43, 64, 0.96)',
  border: '#24506b',
  text: '#e6f0ef',
  gutter: '#3d6178',
  comment: '#6d8c9a',
  string: '#ffb35c',
  keyword: '#6cc5ff',
  type: '#45d6c8',
  number: '#f78c6c',
  punctuation: '#8fa9b4',
};

const TOKEN =
  /(\/\/.*$)|('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")|(@\w+)|\b(const|export|class|return|async|await|function|type|from|import|new|this|true|false)\b|\b(\d\w*)\b|\b([A-Z]\w*)\b|([{}()[\];,.:=<>|&$+\-]+)/g;

interface Token {
  text: string;
  color: string;
}

function tokenize(line: string, language: CodeSnippet['language']): Token[] {
  if (language === 'sh') {
    if (line.startsWith('$')) {
      return [
        { text: '$', color: COLORS.type },
        { text: line.slice(1), color: COLORS.text },
      ];
    }
    const hash = /^([0-9a-f]{7})(\s.*)$/.exec(line);
    if (hash) {
      return [
        { text: hash[1], color: COLORS.string },
        { text: hash[2], color: COLORS.punctuation },
      ];
    }
    return [{ text: line, color: COLORS.punctuation }];
  }

  const tokens: Token[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) tokens.push({ text: line.slice(last, index), color: COLORS.text });
    const color = match[1]
      ? COLORS.comment
      : match[2]
        ? COLORS.string
        : match[3]
          ? COLORS.type
          : match[4]
            ? COLORS.keyword
            : match[5]
              ? COLORS.number
              : match[6]
                ? COLORS.type
                : COLORS.punctuation;
    tokens.push({ text: match[0], color });
    last = index + match[0].length;
  }
  if (last < line.length) tokens.push({ text: line.slice(last), color: COLORS.text });
  return tokens;
}

function roundedPanel(ctx: CanvasRenderingContext2D, width: number, height: number, radius: number, barHeight: number): void {
  ctx.clearRect(0, 0, width, height);
  ctx.beginPath();
  ctx.roundRect(2, 2, width - 4, height - 4, radius);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = COLORS.bar;
  ctx.fillRect(0, 0, width, barHeight);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = COLORS.border;
  ctx.stroke();

  // Window buttons
  ['#ff6f61', '#ffb35c', '#45d6c8'].forEach((color, i) => {
    ctx.beginPath();
    ctx.arc(44 + i * 34, barHeight / 2, 10, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  });
}

/** Draws the editor window with the first `typed` characters of the snippet. */
export function drawEditor(
  canvas: HTMLCanvasElement,
  snippet: CodeSnippet,
  typed: number,
  cursorVisible: boolean,
): void {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const bar = 72;
  roundedPanel(ctx, width, height, 30, bar);

  // File tab
  ctx.font = `500 25px ${FONT}`;
  ctx.textBaseline = 'middle';
  const tabX = 170;
  const tabWidth = ctx.measureText(snippet.file).width + 56;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(tabX, 12, tabWidth, bar - 12);
  ctx.fillStyle = COLORS.type;
  ctx.fillRect(tabX, 12, tabWidth, 4);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(snippet.file, tabX + 28, bar / 2 + 6);

  // Code
  const lineHeight = 47;
  const top = bar + 52;
  const left = 118;
  ctx.font = `500 28px ${FONT}`;
  const lines = snippet.code.split('\n');
  let remaining = typed;
  let cursorX = left;
  let cursorY = top;

  lines.forEach((line, row) => {
    const y = top + row * lineHeight;
    if (remaining < 0) return;
    ctx.fillStyle = COLORS.gutter;
    ctx.textAlign = 'right';
    ctx.fillText(String(row + 1), left - 34, y);
    ctx.textAlign = 'left';

    let x = left;
    for (const token of tokenize(line, snippet.language)) {
      if (remaining <= 0) break;
      const text = token.text.slice(0, remaining);
      ctx.fillStyle = token.color;
      ctx.fillText(text, x, y);
      x += ctx.measureText(text).width;
      remaining -= text.length;
    }
    cursorX = x;
    cursorY = y;
    // The line break counts as one keystroke; stop drawing once the budget runs out.
    remaining -= 1;
  });

  if (cursorVisible) {
    ctx.fillStyle = COLORS.type;
    ctx.fillRect(cursorX + 3, cursorY - 17, 15, 34);
  }
}

/** Draws the small terminal window that floats in front of the editor. */
export function drawTerminal(canvas: HTMLCanvasElement, cursorVisible: boolean): void {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const bar = 60;
  roundedPanel(ctx, width, height, 26, bar);

  ctx.font = `500 24px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.punctuation;
  ctx.fillText('terminal', 160, bar / 2 + 2);

  const rows: Token[][] = [
    [
      { text: '$ ', color: COLORS.type },
      { text: 'ng build', color: COLORS.text },
    ],
    [
      { text: '✔ ', color: COLORS.type },
      { text: 'Browser bundles generated', color: COLORS.punctuation },
    ],
    [
      { text: '✔ ', color: COLORS.type },
      { text: 'Lazy chunk: 3d-scene', color: COLORS.punctuation },
    ],
    [
      { text: '$ ', color: COLORS.type },
      { text: 'git push origin main', color: COLORS.text },
    ],
    [{ text: '$ ', color: COLORS.type }],
  ];
  ctx.font = `500 26px ${FONT}`;
  rows.forEach((row, i) => {
    let x = 40;
    const y = bar + 48 + i * 44;
    for (const token of row) {
      ctx.fillStyle = token.color;
      ctx.fillText(token.text, x, y);
      x += ctx.measureText(token.text).width;
    }
    if (i === rows.length - 1 && cursorVisible) {
      ctx.fillStyle = COLORS.string;
      ctx.fillRect(x + 2, y - 15, 14, 30);
    }
  });
}

/** Label for a floating keycap. */
export function drawKeycap(canvas: HTMLCanvasElement, label: string, color: string): void {
  const ctx = canvas.getContext('2d')!;
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.font = `700 ${label.length > 2 ? size * 0.34 : size * 0.44}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(label, size / 2, size / 2 + size * 0.03);
}
