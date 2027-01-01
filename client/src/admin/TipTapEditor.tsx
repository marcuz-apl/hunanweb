import { useEffect, useRef, useState } from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
import LinkExt from '@tiptap/extension-link';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';
import Table from '@tiptap/extension-table';
import TableRow from '@tiptap/extension-table-row';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import {
  Bold,
  Code,
  Code2,
  Columns2,
  Eye,
  FileCode2,
  FileText,
  Film,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Quote,
  Redo,
  Strikethrough,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo,
} from 'lucide-react';
import { MediaPickerModal } from './MediaPickerModal';
import { htmlToMarkdown, markdownToHtml } from './markdown';

const VideoNode = Node.create({
  name: 'video',
  group: 'block',
  atom: true,
  addAttributes() {
    return {
      src: { default: null },
      poster: { default: null },
      controls: { default: true },
      preload: { default: 'metadata' },
    };
  },
  parseHTML() {
    return [
      {
        tag: 'video',
        getAttrs: (el) => {
          if (typeof el === 'string') return false;
          const srcAttr = el.getAttribute('src') || el.querySelector('source')?.getAttribute('src') || null;
          return {
            src: srcAttr,
            poster: el.getAttribute('poster') || null,
            controls: true,
            preload: 'metadata',
          };
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'video',
      mergeAttributes(HTMLAttributes, { controls: '', preload: 'metadata', playsinline: '' }),
    ];
  },
});

type EditorMode = 'visual' | 'markdown' | 'html';

interface TipTapEditorProps {
  value: string;
  onChange: (html: string) => void;
}

export function TipTapEditor({ value, onChange }: TipTapEditorProps) {
  const [mode, setMode] = useState<EditorMode>('visual');
  const [mdText, setMdText] = useState('');
  const [mdSplitPreview, setMdSplitPreview] = useState(true);
  const [pickerKind, setPickerKind] = useState<'image' | 'video' | null>(null);
  const mdAreaRef = useRef<HTMLTextAreaElement>(null);
  const lastEmittedHtmlRef = useRef<string>(value);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Image.configure({ inline: false }),
      VideoNode,
      LinkExt.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: 'Write your story here (Primary or Secondary Language)...' }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      const html = ed.getHTML();
      lastEmittedHtmlRef.current = html;
      onChange(html);
    },
  });

  // Sync external value changes (e.g. loading another post) into active editor view
  useEffect(() => {
    if (mode === 'visual' && editor && value !== editor.getHTML()) {
      editor.commands.setContent(value, false);
    } else if (mode === 'markdown' && value !== lastEmittedHtmlRef.current) {
      setMdText(htmlToMarkdown(value));
    }
    lastEmittedHtmlRef.current = value;
  }, [value, editor, mode]);

  const switchMode = (nextMode: EditorMode) => {
    if (nextMode === mode) return;
    if (nextMode === 'markdown') {
      const currentHtml = mode === 'visual' && editor ? editor.getHTML() : value;
      setMdText(htmlToMarkdown(currentHtml));
    } else if (nextMode === 'visual' && editor) {
      const currentHtml = mode === 'markdown' ? markdownToHtml(mdText) : value;
      if (currentHtml !== value) {
        lastEmittedHtmlRef.current = currentHtml;
        onChange(currentHtml);
      }
      editor.commands.setContent(currentHtml, false);
    } else if (nextMode === 'html' && mode === 'markdown') {
      const currentHtml = markdownToHtml(mdText);
      if (currentHtml !== value) {
        lastEmittedHtmlRef.current = currentHtml;
        onChange(currentHtml);
      }
    }
    setMode(nextMode);
  };

  const handleMarkdownChange = (nextMd: string) => {
    setMdText(nextMd);
    const html = markdownToHtml(nextMd);
    lastEmittedHtmlRef.current = html;
    onChange(html);
  };

  const insertMarkdownSnippet = (before: string, after = '', placeholder = '') => {
    const el = mdAreaRef.current;
    if (!el) {
      handleMarkdownChange(mdText + before + placeholder + after);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = mdText.slice(start, end) || placeholder;
    const next = mdText.slice(0, start) + before + selected + after + mdText.slice(end);
    handleMarkdownChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const selStart = start + before.length;
      el.setSelectionRange(selStart, selStart + selected.length);
    });
  };

  const insertMarkdownLinePrefix = (prefix: string, placeholder = '') => {
    const el = mdAreaRef.current;
    if (!el) {
      handleMarkdownChange(`${mdText}\n${prefix}${placeholder}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = mdText.slice(start, end);
    if (selected.includes('\n')) {
      const prefixed = selected
        .split('\n')
        .map((line) => `${prefix}${line}`)
        .join('\n');
      const next = mdText.slice(0, start) + prefixed + mdText.slice(end);
      handleMarkdownChange(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start + prefixed.length);
      });
    } else {
      const lineStart = mdText.lastIndexOf('\n', start - 1) + 1;
      const body = selected || placeholder;
      const next = mdText.slice(0, lineStart) + prefix + mdText.slice(lineStart, start) + body + mdText.slice(end);
      handleMarkdownChange(next);
      requestAnimationFrame(() => {
        el.focus();
        const cursor = start + prefix.length;
        el.setSelectionRange(cursor, cursor + body.length);
      });
    }
  };

  const addLink = () => {
    if (mode === 'markdown') {
      const url = window.prompt('Enter URL:', 'https://');
      if (!url || !url.trim()) return;
      insertMarkdownSnippet('[', `](${url.trim()})`, 'link text');
      return;
    }
    if (!editor) return;
    const prev = editor.getAttributes('link').href || '';
    const url = window.prompt('Enter URL:', prev);
    if (url === null) return;
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().setLink({ href: url.trim() }).run();
    }
  };

  const handleMarkdownKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      insertMarkdownSnippet('  ', '', '');
    }
  };

  const btnCls = (active?: boolean) =>
    `rounded-lg p-1.5 transition-colors cursor-pointer ${
      active ? 'bg-[#181715] text-white' : 'text-[#4A4640] hover:bg-[#EFECE6] hover:text-[#181715]'
    }`;

  const modeBtnCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
      active
        ? 'bg-[#181715] text-white shadow-2xs'
        : 'text-[#5E5952] hover:text-[#181715]'
    }`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#DDD7CE] bg-white">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EFEBE4] bg-[#FAF8F5] px-3 py-2">
        <div className="flex flex-wrap items-center gap-0.5">
          {mode === 'visual' && editor && (
            <>
              <button
                type="button"
                title="Heading 2"
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className={btnCls(editor.isActive('heading', { level: 2 }))}
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Heading 3"
                onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
                className={btnCls(editor.isActive('heading', { level: 3 }))}
              >
                <Heading3 className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title="Bold"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={btnCls(editor.isActive('bold'))}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Italic"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={btnCls(editor.isActive('italic'))}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Underline"
                onClick={() => editor.chain().focus().toggleUnderline().run()}
                className={btnCls(editor.isActive('underline'))}
              >
                <UnderlineIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Strikethrough"
                onClick={() => editor.chain().focus().toggleStrike().run()}
                className={btnCls(editor.isActive('strike'))}
              >
                <Strikethrough className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Inline Code"
                onClick={() => editor.chain().focus().toggleCode().run()}
                className={btnCls(editor.isActive('code'))}
              >
                <Code className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title="Bullet List"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={btnCls(editor.isActive('bulletList'))}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Numbered List"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={btnCls(editor.isActive('orderedList'))}
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Blockquote"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={btnCls(editor.isActive('blockquote'))}
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Code Block"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                className={btnCls(editor.isActive('codeBlock'))}
              >
                <FileCode2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Horizontal Divider"
                onClick={() => editor.chain().focus().setHorizontalRule().run()}
                className={btnCls(false)}
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert Table"
                onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
                className={btnCls(editor.isActive('table'))}
              >
                <TableIcon className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button type="button" title="Link" onClick={addLink} className={btnCls(editor.isActive('link'))}>
                <Link2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert Image from Media Library"
                onClick={() => setPickerKind('image')}
                className={btnCls(false)}
              >
                <ImageIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert Video from Media Library"
                onClick={() => setPickerKind('video')}
                className={btnCls(false)}
              >
                <Film className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title="Undo"
                onClick={() => editor.chain().focus().undo().run()}
                className={btnCls(false)}
              >
                <Undo className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Redo"
                onClick={() => editor.chain().focus().redo().run()}
                className={btnCls(false)}
              >
                <Redo className="h-4 w-4" />
              </button>
            </>
          )}

          {mode === 'markdown' && (
            <>
              <button
                type="button"
                title="Heading 2 (## )"
                onClick={() => insertMarkdownLinePrefix('## ', 'Heading')}
                className={btnCls(false)}
              >
                <Heading2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Heading 3 (### )"
                onClick={() => insertMarkdownLinePrefix('### ', 'Subheading')}
                className={btnCls(false)}
              >
                <Heading3 className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title="Bold (**text**)"
                onClick={() => insertMarkdownSnippet('**', '**', 'bold text')}
                className={btnCls(false)}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Italic (*text*)"
                onClick={() => insertMarkdownSnippet('*', '*', 'italic text')}
                className={btnCls(false)}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Strikethrough (~~text~~)"
                onClick={() => insertMarkdownSnippet('~~', '~~', 'strikethrough')}
                className={btnCls(false)}
              >
                <Strikethrough className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Inline Code (`code`)"
                onClick={() => insertMarkdownSnippet('`', '`', 'code')}
                className={btnCls(false)}
              >
                <Code className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Fenced Code Block (```)"
                onClick={() => insertMarkdownSnippet('\n```\n', '\n```\n', 'code block')}
                className={btnCls(false)}
              >
                <FileCode2 className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title="Bullet List (- )"
                onClick={() => insertMarkdownLinePrefix('- ', 'List item')}
                className={btnCls(false)}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Numbered List (1. )"
                onClick={() => insertMarkdownLinePrefix('1. ', 'List item')}
                className={btnCls(false)}
              >
                <ListOrdered className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Task List (- [ ] )"
                onClick={() => insertMarkdownLinePrefix('- [ ] ', 'Task item')}
                className={btnCls(false)}
              >
                <ListChecks className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Blockquote (> )"
                onClick={() => insertMarkdownLinePrefix('> ', 'Quote')}
                className={btnCls(false)}
              >
                <Quote className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Horizontal Rule (---)"
                onClick={() => insertMarkdownSnippet('\n\n---\n\n')}
                className={btnCls(false)}
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert GFM Table"
                onClick={() =>
                  insertMarkdownSnippet(
                    '\n| Column 1 | Column 2 | Column 3 |\n| --- | --- | --- |\n| Cell 1 | Cell 2 | Cell 3 |\n'
                  )
                }
                className={btnCls(false)}
              >
                <TableIcon className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button type="button" title="Insert Link ([text](url))" onClick={addLink} className={btnCls(false)}>
                <Link2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert Image from Media Library"
                onClick={() => setPickerKind('image')}
                className={btnCls(false)}
              >
                <ImageIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                title="Insert Video from Media Library"
                onClick={() => setPickerKind('video')}
                className={btnCls(false)}
              >
                <Film className="h-4 w-4" />
              </button>
              <span className="mx-1 h-4 w-px bg-[#DFD9D0]" />
              <button
                type="button"
                title={mdSplitPreview ? 'Hide live split preview' : 'Show live split preview'}
                onClick={() => setMdSplitPreview((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  mdSplitPreview
                    ? 'bg-[#C42026]/10 text-[#C42026]'
                    : 'text-[#5E5952] hover:bg-[#EFECE6] hover:text-[#181715]'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Preview
              </button>
            </>
          )}

          {mode === 'html' && (
            <span className="px-2 text-xs font-medium text-[#6B655D]">Raw HTML Source Mode</span>
          )}
        </div>

        {/* 3-Mode Segmented Switcher */}
        <div
          className="inline-flex items-center rounded-lg border border-[#DDD7CE] bg-white p-0.5"
          role="tablist"
          aria-label="Editor mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'visual'}
            onClick={() => switchMode('visual')}
            className={modeBtnCls(mode === 'visual')}
          >
            <Eye className="h-3.5 w-3.5" />
            Visual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'markdown'}
            onClick={() => switchMode('markdown')}
            className={modeBtnCls(mode === 'markdown')}
          >
            <FileText className="h-3.5 w-3.5" />
            Markdown
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'html'}
            onClick={() => switchMode('html')}
            className={modeBtnCls(mode === 'html')}
          >
            <Code2 className="h-3.5 w-3.5" />
            HTML
          </button>
        </div>
      </div>

      {/* Editor Body */}
      {mode === 'visual' ? (
        <EditorContent editor={editor} className="prose prose-stone max-w-none" />
      ) : mode === 'markdown' ? (
        <div className={mdSplitPreview ? 'grid lg:grid-cols-2 lg:divide-x lg:divide-[#EFEBE4]' : ''}>
          <div className="flex flex-col">
            <div className="flex items-center justify-between border-b border-[#F2EEE8] bg-[#FCFBF9] px-4 py-1.5 text-[11px] font-medium text-[#7B746B]">
              <span>GitHub-Flavored Markdown (GFM)</span>
              <span className="font-mono">**bold** · ## heading · | table | · ```code```</span>
            </div>
            <textarea
              ref={mdAreaRef}
              value={mdText}
              onChange={(e) => handleMarkdownChange(e.target.value)}
              onKeyDown={handleMarkdownKeyDown}
              rows={20}
              placeholder="# Write in Markdown (Primary or Secondary Language)..."
              className="min-h-[420px] w-full flex-1 resize-y bg-[#FAF8F5]/40 p-4 font-mono text-sm leading-relaxed text-[#181715] focus:bg-white focus:outline-none"
            />
          </div>
          {mdSplitPreview && (
            <div className="flex flex-col bg-white">
              <div className="border-b border-[#F2EEE8] bg-[#FCFBF9] px-4 py-1.5 text-[11px] font-medium text-[#7B746B]">
                Live Preview
              </div>
              <div
                className="article-prose min-h-[420px] flex-1 overflow-auto p-5 text-[#22201E]"
                dangerouslySetInnerHTML={{ __html: value || '<p class="text-[#8A8379] italic">Preview appears here as you type…</p>' }}
              />
            </div>
          )}
        </div>
      ) : (
        <textarea
          value={value}
          onChange={(e) => {
            lastEmittedHtmlRef.current = e.target.value;
            onChange(e.target.value);
          }}
          rows={20}
          className="w-full resize-y bg-[#181715] p-4 font-mono text-xs leading-relaxed text-[#EFECE6] focus:outline-none"
        />
      )}

      <MediaPickerModal
        open={pickerKind !== null}
        kind={pickerKind || 'all'}
        onClose={() => setPickerKind(null)}
        onSelect={(item) => {
          if (mode === 'markdown') {
            if (item.media_kind === 'video') {
              const posterAttr = item.poster_path ? ` poster="${item.poster_path}"` : '';
              insertMarkdownSnippet(
                `\n\n<video controls preload="metadata" playsinline src="${item.file_path}"${posterAttr}></video>\n\n`
              );
            } else {
              const alt = (item.alt_text || item.title || '').replace(/\]/g, '\\]');
              insertMarkdownSnippet(`\n\n![${alt}](${item.file_path})\n\n`);
            }
            return;
          }
          if (mode === 'html') {
            if (item.media_kind === 'video') {
              const posterAttr = item.poster_path ? ` poster="${item.poster_path}"` : '';
              onChange(`${value}\n<video controls preload="metadata" playsinline src="${item.file_path}"${posterAttr}></video>\n`);
            } else {
              const alt = (item.alt_text || item.title || '').replace(/"/g, '&quot;');
              onChange(`${value}\n<img src="${item.file_path}" alt="${alt}" />\n`);
            }
            return;
          }
          if (!editor) return;
          if (item.media_kind === 'video') {
            editor
              .chain()
              .focus()
              .insertContent({
                type: 'video',
                attrs: { src: item.file_path, poster: item.poster_path || null },
              })
              .run();
          } else {
            editor
              .chain()
              .focus()
              .setImage({ src: item.file_path, alt: item.alt_text || item.title })
              .run();
          }
        }}
      />
    </div>
  );
}
