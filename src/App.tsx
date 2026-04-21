import { useMemo, useState } from 'react';

const fencePattern = /^(```|~~~)/;
const headingPattern = /^#{1,6}\s+/;
const headingLoosePattern = /^(#{1,6})([^#\s].*)$/;
const listPattern = /^\s{0,3}(?:[-*+]\s+|\d+\.\s+)/;
const listLoosePattern = /^(\s{0,3})(?:[•·●▪◦‣－—–-]|\d+[.)])\s*(.+)$/;
const quotePattern = /^\s{0,3}>\s?/;
const tablePattern = /^\s*\|.*\|\s*$/;
const thematicBreakPattern = /^\s{0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/;
const htmlTagPattern = /^\s*<[^>]+>\s*$/;
const titleLikePattern = /^(?:一|二|三|四|五|六|七|八|九|十|\d+)[、.．]|^[（(]?[一二三四五六七八九十\d]+[）)]|^[A-Za-z]\.|^(?:背景|目标|结论|总结|原因|建议|方案|步骤|说明|问题|风险|优势|劣势|注意事项|实施方式|适用场景|本周进展|下周计划|会议纪要|工作汇报|解决方案)[:：]$/;
const sentenceEndingPattern = /[。！？!?；;：:]$/;
const closingPunctuationPattern = /[。！？!?；;：:）】》」』”'"`]$/;

const initialMarkdown = `# 周会纪要

## 本周进展

1) 已完成登录页重构
2) 修复了导出模块中的样式丢失问题

## 下周计划

- 接入 WPS 兼容导出
- 优化 AI 生成内容的排版
`;

function stripMarkdownMarkers(line: string) {
  return line
    .replace(/^#{1,6}\s+/g, '')
    .replace(/^>\s*/g, '')
    .replace(/^\s*[-*+]\s+/g, '• ')
    .replace(/^\s*\d+[.)]\s+/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\(([^)]+)\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1')
    .replace(/[|]/g, ' ')
    .trim();
}

function isFence(line: string) {
  return fencePattern.test(line.trim());
}

function isHeading(line: string) {
  return headingPattern.test(line.trim());
}

function isList(line: string) {
  return listPattern.test(line);
}

function isQuote(line: string) {
  return quotePattern.test(line);
}

function isTable(line: string) {
  return tablePattern.test(line);
}

function isThematicBreak(line: string) {
  return thematicBreakPattern.test(line.trim());
}

function isHtmlTag(line: string) {
  return htmlTagPattern.test(line);
}

function isStructuralBlock(line: string) {
  return isHeading(line) || isList(line) || isQuote(line) || isTable(line) || isFence(line) || isThematicBreak(line) || isHtmlTag(line);
}

function normalizeInlineSpacing(line: string) {
  return line
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+$/g, '')
    .replace(/^\s+/g, '')
    .replace(/\s+([，。！？；：、）】》」』])/g, '$1')
    .replace(/([（【《「『])\s+/g, '$1')
    .replace(/([\u4e00-\u9fa5])\s+([，。！？；：、])/g, '$1$2')
    .replace(/([，。！？；：、])\s+([\u4e00-\u9fa5])/g, '$1$2')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanupRedundantSymbols(line: string) {
  return line
    .replace(/^[\s>*-]*(?:\[注\]|【注】|（注）|\(注\)|PS[:：]?|备注[:：]?)[\s:：-]*/i, '')
    .replace(/^[\s>*-]*(?:#+\s*)?(?:输出如下|结果如下|整理如下|如下所示|回复如下|改写如下|优化如下)[:：]?\s*/i, '')
    .replace(/^[\s>*-]*(?:当然可以|可以的|好的|没问题|下面是|以下是|我来帮你|我已经帮你|为你整理如下)[，,:：\s]*/i, '')
    .replace(/[“”"']?(?:以上内容由AI生成|以下内容由AI生成|由AI生成|AI生成如下|模型输出如下|以下为整理结果|希望这对你有帮助|如需我继续可以告诉我)[”"']?[。！!]?$/i, '')
    .replace(/[（(]?(?:完|结束|全文完|输出完毕|生成完毕)[）)]?$/i, '')
    .replace(/^[\s>*-]*[-=~*_]{3,}[\s]*$/g, '')
    .replace(/[~]{2,}/g, '')
    .replace(/[·•●▪◦]{2,}/g, '•')
    .replace(/[!！?？]{3,}/g, '！')
    .replace(/[。]{2,}/g, '。')
    .replace(/[，,]{2,}/g, '，')
    .replace(/[;；]{2,}/g, '；')
    .replace(/[：:]{2,}/g, '：')
    .replace(/(?:\s*[>|｜|]\s*){3,}/g, ' ')
    .replace(/^[\s>*-]*(?:复制如下|可直接复制|以下可直接使用|可直接发送)[:：]?\s*/i, '')
    .trim();
}

function normalizeLineSyntax(line: string) {
  const trimmedRight = cleanupRedundantSymbols(line.replace(/[\t ]+$/g, ''));
  const trimmed = trimmedRight.trim();
  if (!trimmed) return '';
  if (isFence(trimmedRight)) return '';
  if (isTable(trimmedRight) || isHtmlTag(trimmedRight)) return stripMarkdownMarkers(trimmedRight);

  const headingMatch = trimmed.match(headingLoosePattern);
  if (headingMatch) return normalizeInlineSpacing(cleanupRedundantSymbols(stripMarkdownMarkers(headingMatch[2])));

  if (quotePattern.test(trimmed)) {
    return normalizeInlineSpacing(cleanupRedundantSymbols(stripMarkdownMarkers(trimmed.replace(/^>\s*/, ''))));
  }

  if (titleLikePattern.test(trimmed)) {
    return normalizeInlineSpacing(stripMarkdownMarkers(trimmed.replace(/[:：]$/, '')));
  }

  const listMatch = trimmedRight.match(listLoosePattern);
  if (listMatch) {
    const indent = listMatch[1] ?? '';
    const marker = trimmed.match(/^\d+[.)]/) ? '' : '• ';
    return `${indent}${marker}${normalizeInlineSpacing(cleanupRedundantSymbols(stripMarkdownMarkers(listMatch[2])))}`.trim();
  }

  return normalizeInlineSpacing(cleanupRedundantSymbols(stripMarkdownMarkers(trimmedRight)));
}

function joinParagraphLine(previousLine: string, nextLine: string) {
  if (!previousLine) return nextLine;
  if (!nextLine) return previousLine;
  if (/[-\/]$/.test(previousLine)) return `${previousLine}${nextLine}`;
  const needsSpace = /[A-Za-z0-9]$/.test(previousLine) && /^[A-Za-z0-9]/.test(nextLine);
  return `${previousLine}${needsSpace ? ' ' : ''}${nextLine}`;
}

function shouldMergeParagraphLines(previousLine: string, nextLine: string) {
  if (!previousLine || !nextLine) return false;
  if (isStructuralBlock(previousLine) || isStructuralBlock(nextLine)) return false;
  if (titleLikePattern.test(previousLine) || titleLikePattern.test(nextLine)) return false;
  if (sentenceEndingPattern.test(previousLine) || closingPunctuationPattern.test(previousLine)) return false;
  if (/^[•\-]/.test(nextLine)) return false;
  return true;
}

function mergeWrappedParagraphs(lines: string[]) {
  const merged: string[] = [];
  let inFence = false;

  for (const current of lines) {
    if (isFence(current)) {
      inFence = !inFence;
      merged.push(current);
      continue;
    }
    if (inFence || current.trim() === '') {
      merged.push(current);
      continue;
    }
    const previous = merged.length > 0 ? merged[merged.length - 1] : '';
    if (previous && /^[•\-]/.test(current) && !/[。！？!?；;：:]$/.test(previous) && !titleLikePattern.test(previous)) {
      merged[merged.length - 1] = joinParagraphLine(previous, current);
      continue;
    }
    if (previous && shouldMergeParagraphLines(previous, current)) {
      merged[merged.length - 1] = joinParagraphLine(previous, current);
      continue;
    }
    merged.push(current);
  }

  return merged;
}

function shouldKeepBlankLine(previousLine: string, nextLine: string) {
  if (!previousLine || !nextLine) return false;
  if (isFence(previousLine) || isFence(nextLine)) return false;
  if (isTable(previousLine) || isTable(nextLine)) return false;
  if (isList(previousLine) || isList(nextLine)) return false;
  if (isQuote(previousLine) || isQuote(nextLine)) return false;
  if (isHeading(previousLine) || isHeading(nextLine)) return false;
  if (isThematicBreak(previousLine) || isThematicBreak(nextLine)) return false;
  if (isHtmlTag(previousLine) || isHtmlTag(nextLine)) return false;
  return !isStructuralBlock(previousLine) && !isStructuralBlock(nextLine);
}

function normalizeBlankLines(input: string) {
  const lines = input.split('\n');
  const normalized: string[] = [];
  let inFence = false;

  for (let i = 0; i < lines.length; i += 1) {
    const current = lines[i];
    if (isFence(current)) {
      inFence = !inFence;
      normalized.push(current);
      continue;
    }
    if (inFence) {
      normalized.push(current);
      continue;
    }
    if (current.trim() !== '') {
      normalized.push(current);
      continue;
    }
    const previousLine = normalized.length > 0 ? normalized[normalized.length - 1] : '';
    let nextIndex = i + 1;
    while (nextIndex < lines.length && lines[nextIndex].trim() === '') nextIndex += 1;
    const nextLine = nextIndex < lines.length ? lines[nextIndex] : '';
    if (shouldKeepBlankLine(previousLine.trimEnd(), nextLine.trimEnd())) normalized.push('');
  }

  return normalized.filter((line, index) => !(line === '' && normalized[index - 1] === '')).join('\n').trim();
}

function finalizeCompactText(input: string) {
  return input
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, '').replace(/^\s+/g, '').trim())
    .filter((line) => line !== '')
    .join('\n')
    .trim();
}

function autoTypesetMarkdown(input: string) {
  const rawLines = input.replace(/\r\n?/g, '\n').split('\n');
  const syntaxNormalized: string[] = [];
  let inFence = false;

  for (const rawLine of rawLines) {
    const line = rawLine.replace(/\t/g, '  ');
    if (isFence(line)) {
      inFence = !inFence;
      syntaxNormalized.push(line.replace(/[\t ]+$/g, ''));
      continue;
    }
    if (inFence) {
      syntaxNormalized.push(line.replace(/[\t ]+$/g, ''));
      continue;
    }
    syntaxNormalized.push(normalizeLineSyntax(line));
  }

  return finalizeCompactText(normalizeBlankLines(mergeWrappedParagraphs(syntaxNormalized).join('\n')));
}

function autoTypesetMarkdownCompact(input: string) {
  return finalizeCompactText(autoTypesetMarkdown(input));
}

export default function App() {
  const [sourceMarkdown, setSourceMarkdown] = useState(initialMarkdown);
  const [localMarkdown, setLocalMarkdown] = useState(() => autoTypesetMarkdownCompact(initialMarkdown));
  const [aiMarkdown, setAiMarkdown] = useState<string | null>(null);
  const [status, setStatus] = useState('先选择本地快速整理或 AI 智能整理，再复制结果。');
  const [isCopying, setIsCopying] = useState(false);
  const [isAiCleaning, setIsAiCleaning] = useState(false);
  const [isLocalFormatting, setIsLocalFormatting] = useState(false);

  const displayMarkdown = aiMarkdown ?? localMarkdown;
  const stats = useMemo(() => {
    const text = displayMarkdown.trim();
    return { lineCount: text ? text.split('\n').length : 0, charCount: text.length };
  }, [displayMarkdown]);

  const handleLocalFormat = () => {
    setIsLocalFormatting(true);
    const result = autoTypesetMarkdownCompact(sourceMarkdown);
    setLocalMarkdown(result);
    setAiMarkdown(null);
    setStatus('本地快速整理完成，已按成功版本策略强力删除空行。');
    setIsLocalFormatting(false);
  };

  const handleAiClean = async () => {
    if (!sourceMarkdown.trim()) {
      setStatus('请先粘贴 Markdown 内容。');
      return;
    }

    try {
      setIsAiCleaning(true);
      setStatus('正在使用 DeepSeek 智能清理干净正文，请稍候...');

      const response = await fetch('/api/ai-clean', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'deepseek-reasoner',
          messages: [
            {
              role: 'system',
              content: '你是一个中文内容净化助手。你的任务是：在不改变原意、不改变事实、不擅自扩写的前提下，把输入内容清理成可以直接复制发送的干净正文。必须删除 Markdown 标记和格式符号，例如 #、##、**、*、`、```、>、多余的列表符号、链接包裹符号、装饰分隔线、AI 套话、提示语、重复标点、冗余尾巴。保留正文语义，输出自然、干净、可直接粘贴的中文文本。除清理后的正文外，不要输出任何解释。',
            },
            {
              role: 'user',
              content: `请把下面内容清理成可直接复制的干净正文，只返回清理结果：\n\n${localMarkdown}`,
            },
          ],
          temperature: 0.1,
          stream: false,
          max_tokens: 4000,
        }),
      });

      if (!response.ok) {
        throw new Error('AI clean request failed');
      }

      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content?.trim();
      if (!content) {
        throw new Error('Empty AI response');
      }

      setAiMarkdown(content);
      setStatus('AI 智能清理完成，右侧已更新为可直接复制的干净正文。');
    } catch (error) {
      console.error(error);
      setStatus('AI 智能清理失败，已保留本地清理结果。');
    } finally {
      setIsAiCleaning(false);
    }
  };

  const handleCopyResult = async () => {
    if (!displayMarkdown.trim()) {
      setStatus('请先粘贴 Markdown 内容。');
      return;
    }

    try {
      setIsCopying(true);
      await navigator.clipboard.writeText(displayMarkdown);
      setStatus('已复制清理结果，可直接粘贴到对话框或 WPS。');
    } catch (error) {
      console.error(error);
      setStatus('复制失败，请手动选中下方结果。');
    } finally {
      setIsCopying(false);
    }
  };

  return (
    <div className="app-shell simple-shell">
      <header className="simple-hero">
        <span className="badge">2 步完成</span>
        <h1>粘贴 Markdown，先整理再复制</h1>
        <p>你可以自己选择使用本地快速整理，或使用 AI 智能整理。本地快速整理会沿用之前成功版本的强力压缩策略，优先去掉空行、空格和 Markdown 标记。</p>
      </header>

      <main className="simple-panel dual-panel">
        <section className="editor-block">
          <div className="panel-topbar">
            <div><strong>步骤 1：</strong>粘贴内容</div>
            <div className="panel-meta">
              <span>{stats.lineCount} 行</span>
              <span>{stats.charCount} 字</span>
            </div>
          </div>

          <textarea
            className="simple-textarea"
            value={sourceMarkdown}
            onChange={(event) => {
              setSourceMarkdown(event.target.value);
              setLocalMarkdown(autoTypesetMarkdownCompact(event.target.value));
              setAiMarkdown(null);
            }}
            placeholder="把 AI 生成的 Markdown 直接粘贴到这里"
          />
        </section>

        <section className="editor-block result-block">
          <div className="panel-topbar">
            <div><strong>步骤 2：</strong>复制结果</div>
            <div className="panel-actions">
              <button className="ghost-mini" onClick={handleLocalFormat} disabled={isLocalFormatting}>
                {isLocalFormatting ? '本地整理中...' : '本地快速整理'}
              </button>
              <button className="ghost-mini" onClick={handleAiClean} disabled={isAiCleaning}>
                {isAiCleaning ? 'AI 清理中...' : 'AI 智能整理'}
              </button>
              <button className="copy-mini" onClick={handleCopyResult} disabled={isCopying}>
                {isCopying ? '复制中...' : '复制'}
              </button>
            </div>
          </div>

          <textarea
            className="simple-textarea result-textarea"
            value={displayMarkdown}
            readOnly
            placeholder="这里会显示自动转换后的结果"
          />
        </section>
      </main>

      <footer className="simple-footer">
        <p>{status}</p>
      </footer>
    </div>
  );
}
