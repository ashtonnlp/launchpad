import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, Color } from "@tiptap/extension-text-style";
import { useEffect, useCallback, useState, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading1,
  Heading2,
  List,
  ListOrdered,
  Link as LinkIcon,
  Unlink,
  Undo2,
  Redo2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Pencil,
  ChevronDown,
  RotateCcw,
  Minus,
} from "lucide-react";

interface RichTextEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

function ensureProtocol(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed)) return trimmed;
  if (/^(mailto:|tel:)/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

const COLOR_PRESETS = [
  { label: "Black", value: "#000000" },
  { label: "Dark Gray", value: "#374151" },
  { label: "Gray", value: "#6b7280" },
  { label: "Light Gray", value: "#9ca3af" },
  { label: "White", value: "#ffffff" },
  { label: "Red", value: "#ef4444" },
  { label: "Orange", value: "#f97316" },
  { label: "Amber", value: "#f59e0b" },
  { label: "Green", value: "#22c55e" },
  { label: "Teal", value: "#14b8a6" },
  { label: "Blue", value: "#3b82f6" },
  { label: "Indigo", value: "#6366f1" },
  { label: "Purple", value: "#a855f7" },
  { label: "Pink", value: "#ec4899" },
  { label: "Rose", value: "#f43f5e" },
];

export function RichTextEditor({
  content,
  onChange,
  placeholder = "Start typing...",
}: RichTextEditorProps) {
  const [linkUrl, setLinkUrl] = useState("");
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [colorPickerPos, setColorPickerPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  const [selectionKey, setSelectionKey] = useState(0);
  const colorPickerRef = useRef<HTMLDivElement>(null);
  const colorButtonRef = useRef<HTMLButtonElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2] },
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
          HTMLAttributes: {
            class: "underline cursor-pointer",
            target: "_blank",
            rel: "noopener noreferrer",
          },
        },
      }),
      TextStyle,
      Color,
      TextAlign.configure({
        types: ["heading", "paragraph"],
      }),
    ],
    content,
    onUpdate: ({ editor }) => {
      onChange(editor.getHTML());
    },
    onSelectionUpdate: () => {
      setSelectionKey((k) => k + 1);
    },
    onTransaction: () => {
      setSelectionKey((k) => k + 1);
    },
    editorProps: {
      attributes: {
        class:
          "prose prose-sm max-w-none focus:outline-none min-h-[100px] px-3 py-2 text-sm",
      },
    },
  });

  // Sync external content changes
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content);
    }
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close color picker on click outside
  useEffect(() => {
    if (!showColorPicker) return;
    function handleClick(e: MouseEvent) {
      if (
        colorPickerRef.current &&
        !colorPickerRef.current.contains(e.target as Node) &&
        colorButtonRef.current &&
        !colorButtonRef.current.contains(e.target as Node)
      ) {
        setShowColorPicker(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showColorPicker]);

  const isLinkActive = editor?.isActive("link") ?? false;
  const currentLinkHref = isLinkActive
    ? (editor?.getAttributes("link")?.href as string) || ""
    : "";

  // Get current text color from editor state
  const currentColor =
    (editor?.getAttributes("textStyle")?.color as string) || "";

  const applyLink = useCallback(() => {
    if (!editor) return;
    const url = ensureProtocol(linkUrl);
    if (url) {
      editor
        .chain()
        .focus()
        .extendMarkRange("link")
        .setLink({ href: url })
        .run();
    }
    setLinkUrl("");
    setShowLinkInput(false);
  }, [editor, linkUrl]);

  const removeLink = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setShowLinkInput(false);
    setLinkUrl("");
  }, [editor]);

  const openLinkEditor = useCallback((prefill: string = "") => {
    setLinkUrl(prefill);
    setShowLinkInput(true);
  }, []);

  const setColor = useCallback(
    (color: string) => {
      if (!editor) return;
      editor.chain().focus().setColor(color).run();
      setShowColorPicker(false);
    },
    [editor]
  );

  const unsetColor = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().unsetColor().run();
    setShowColorPicker(false);
  }, [editor]);

  if (!editor) return null;

  return (
    <div className="border border-border rounded-xl bg-card">
      {/* Toolbar */}
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b border-border bg-muted/50 flex-wrap rounded-t-xl">
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          active={editor.isActive("bold")}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          active={editor.isActive("italic")}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          active={editor.isActive("underline")}
          title="Underline"
        >
          <UnderlineIcon className="w-3.5 h-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        {/* Text Color */}
        <div className="relative">
          <button
            ref={colorButtonRef}
            onClick={() => {
              const buttonRect = colorButtonRef.current?.getBoundingClientRect();
              if (buttonRect) {
                setColorPickerPos({
                  top: buttonRect.bottom + 4,
                  left: buttonRect.left,
                });
              }
              setShowColorPicker(!showColorPicker);
            }}
            title="Text Color"
            className={`flex items-center gap-0.5 p-1.5 rounded transition-colors cursor-pointer ${
              showColorPicker || currentColor
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            }`}
          >
            <div className="flex flex-col items-center">
              <span className="text-[11px] font-bold leading-none">A</span>
              <div
                className="w-3.5 h-[3px] rounded-[1px] mt-[1px]"
                style={{
                  backgroundColor: currentColor || "#374151",
                }}
              />
            </div>
            <ChevronDown className="w-2.5 h-2.5 opacity-60" />
          </button>

          {showColorPicker && createPortal(
            <div
              ref={colorPickerRef}
              className="fixed z-[9999] bg-popover border border-border rounded-lg shadow-lg p-2 w-[196px]"
              style={{ top: colorPickerPos.top, left: colorPickerPos.left }}
            >
              <div className="flex items-center justify-between mb-1.5 px-0.5">
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Text Color
                </span>
                {currentColor && (
                  <button
                    onClick={unsetColor}
                    className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                    title="Reset to default"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    Reset
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.value}
                    onClick={() => setColor(c.value)}
                    title={c.label}
                    className={`w-8 h-8 rounded-md border transition-all hover:scale-110 cursor-pointer ${
                      currentColor === c.value
                        ? "ring-2 ring-primary ring-offset-1 border-primary"
                        : "border-border hover:border-foreground/30"
                    }`}
                    style={{ backgroundColor: c.value }}
                  />
                ))}
              </div>
              {/* Custom color input */}
              <div className="mt-2 pt-2 border-t border-border">
                <div className="flex items-center gap-2">
                  <label className="text-[10px] text-muted-foreground font-medium shrink-0">
                    Custom
                  </label>
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="color"
                      value={currentColor || "#000000"}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-6 h-6 rounded border border-border cursor-pointer p-0 bg-transparent [&::-webkit-color-swatch-wrapper]:p-0.5 [&::-webkit-color-swatch]:rounded-sm [&::-webkit-color-swatch]:border-0"
                    />
                    <input
                      type="text"
                      value={currentColor || ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                          setColor(v);
                        }
                      }}
                      placeholder="#000000"
                      className="flex-1 text-[11px] font-mono bg-muted/50 border border-border rounded px-1.5 py-0.5 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
                    />
                  </div>
                </div>
              </div>
            </div>,
            document.body
          )}
        </div>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 1 }).run()
          }
          active={editor.isActive("heading", { level: 1 })}
          title="Heading 1"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() =>
            editor.chain().focus().toggleHeading({ level: 2 }).run()
          }
          active={editor.isActive("heading", { level: 2 })}
          title="Heading 2"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          active={editor.isActive("bulletList")}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          active={editor.isActive("orderedList")}
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign("left").run()}
          active={editor.isActive({ textAlign: "left" })}
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign("center").run()}
          active={editor.isActive({ textAlign: "center" })}
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign("right").run()}
          active={editor.isActive({ textAlign: "right" })}
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        {isLinkActive ? (
          <>
            <ToolbarButton
              onClick={() => openLinkEditor(currentLinkHref)}
              active
              title={`Edit Link: ${currentLinkHref}`}
            >
              <Pencil className="w-3.5 h-3.5" />
            </ToolbarButton>
            <ToolbarButton
              onClick={removeLink}
              active={false}
              title="Remove Link"
            >
              <Unlink className="w-3.5 h-3.5" />
            </ToolbarButton>
          </>
        ) : (
          <ToolbarButton
            onClick={() => openLinkEditor("")}
            active={showLinkInput}
            title="Add Link"
          >
            <LinkIcon className="w-3.5 h-3.5" />
          </ToolbarButton>
        )}

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title="Divider"
        >
          <Minus className="w-3.5 h-3.5" />
        </ToolbarButton>

        <div className="w-px h-5 bg-border mx-1" />

        <ToolbarButton
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </ToolbarButton>
      </div>

      {/* Link info bar */}
      {isLinkActive && !showLinkInput && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-accent/30 text-xs">
          <LinkIcon className="w-3 h-3 text-muted-foreground shrink-0" />
          <a
            href={currentLinkHref}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline truncate flex-1 min-w-0"
            title={currentLinkHref}
          >
            {currentLinkHref}
          </a>
          <button
            onClick={() => openLinkEditor(currentLinkHref)}
            className="text-muted-foreground hover:text-foreground shrink-0"
            title="Edit link"
          >
            <Pencil className="w-3 h-3" />
          </button>
          <button
            onClick={removeLink}
            className="text-muted-foreground hover:text-destructive shrink-0"
            title="Remove link"
          >
            <Unlink className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Link edit bar */}
      {showLinkInput && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-accent/50">
          <LinkIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") {
                setShowLinkInput(false);
                setLinkUrl("");
              }
            }}
            placeholder="https://..."
            className="flex-1 text-xs bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground"
            autoFocus
          />
          <button
            onClick={applyLink}
            className="px-2 py-0.5 text-xs font-medium bg-primary text-primary-foreground rounded hover:opacity-90"
          >
            Apply
          </button>
          <button
            onClick={() => {
              setShowLinkInput(false);
              setLinkUrl("");
            }}
            className="px-2 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Editor */}
      <div className="relative">
        {editor.isEmpty && (
          <div className="absolute top-2 left-3 text-sm text-muted-foreground pointer-events-none">
            {placeholder}
          </div>
        )}
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

function ToolbarButton({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`p-1.5 rounded transition-colors ${
        active
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:text-foreground hover:bg-accent"
      } ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
    >
      {children}
    </button>
  );
}