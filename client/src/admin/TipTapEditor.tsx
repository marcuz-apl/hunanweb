import { useEffect, useState } from 'react';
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
  Code2,
  Film,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo,
} from 'lucide-react';
import { MediaPickerModal } from './MediaPickerModal';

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

interface TipTapEditorProps {
  value: string;
  onChange: (html: string) => void;
}

export function TipTapEditor({ value, onChange }: TipTapEditorProps) {
  const [mode, setMode] = useState<'visual' | 'html'>('visual');
  const [pickerKind, setPickerKind] = useState<'image' | 'video' | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Image.configure({ inline: false }),
      VideoNode,
      LinkExt.configure({ openOnClick: false }),
      Placeholder.configure({ placeholder: 'Write your story here (English or 中文)...' }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
  });

  useEffect(() => {
    if (editor && mode === 'visual' && value !== editor.getHTML()) {
      editor.commands.setContent(value, false);
    }
  }, [value, editor, mode]);

  const addLink = () => {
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

  const btnCls = (active?: boolean) =>
    `rounded-lg p-1.5 transition-colors cursor-pointer ${
      active ? 'bg-[#181715] text-white' : 'text-[#4A4640] hover:bg-[#EFECE6] hover:text-[#181715]'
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
          {mode === 'html' && (
            <span className="px-2 text-xs font-medium text-[#6B655D]">Raw HTML Source Mode</span>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMode((m) => (m === 'visual' ? 'html' : 'visual'))}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium cursor-pointer ${
            mode === 'html'
              ? 'border-[#181715] bg-[#181715] text-white'
              : 'border-[#DDD7CE] bg-white text-[#4A4640] hover:border-[#181715]'
          }`}
        >
          <Code2 className="h-3.5 w-3.5" />
          {mode === 'visual' ? 'HTML' : 'Visual'}
        </button>
      </div>

      {/* Editor Body */}
      {mode === 'visual' ? (
        <EditorContent editor={editor} className="prose prose-stone max-w-none" />
      ) : (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={20}
          className="w-full resize-y bg-[#181715] p-4 font-mono text-xs leading-relaxed text-[#EFECE6] focus:outline-none"
        />
      )}

      <MediaPickerModal
        open={pickerKind !== null}
        kind={pickerKind || 'all'}
        onClose={() => setPickerKind(null)}
        onSelect={(item) => {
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
