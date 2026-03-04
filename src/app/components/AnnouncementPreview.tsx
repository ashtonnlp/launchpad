import { X, ExternalLink } from "lucide-react";

interface PreviewProps {
  type: "banner" | "modal";
  content: string;
  cta_text: string | null;
  cta_url: string | null;
  bg_color: string;
  text_color: string;
  position: "top" | "bottom";
  max_width?: string;
}

// Helper to check if content is HTML or plain text
function isHtml(str: string): boolean {
  return /<[a-z][\s\S]*>/i.test(str);
}

// Strip HTML to get plain text (for banner single-line display)
function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").trim();
}

function ContentRenderer({
  content,
  textColor,
  className = "",
  asInline = false,
  truncate = false,
}: {
  content: string;
  textColor: string;
  className?: string;
  asInline?: boolean;
  truncate?: boolean;
}) {
  if (!content || stripHtml(content) === "") {
    return (
      <span className={className} style={{ color: textColor, opacity: 0.6 }}>
        Your broadcast message here...
      </span>
    );
  }

  if (asInline || !isHtml(content)) {
    // For plain text or explicit inline mode
    return (
      <span className={`${className} ${truncate ? "line-clamp-2" : ""}`} style={{ color: textColor }}>
        {stripHtml(content)}
      </span>
    );
  }

  // Render HTML content (for modals and banners with rich text)
  return (
    <div
      className={`rich-preview ${className} ${truncate ? "line-clamp-2" : ""}`}
      style={{ color: textColor }}
      dangerouslySetInnerHTML={{ __html: content }}
    />
  );
}

export function AnnouncementPreview({
  type,
  content,
  cta_text,
  cta_url,
  bg_color,
  text_color,
  position,
  max_width = "480",
}: PreviewProps) {
  if (type === "banner") {
    return (
      <div className="relative rounded-lg overflow-hidden border border-border">
        {/* Simulated page */}
        <div className="bg-white min-h-[320px] flex flex-col">
          {position === "top" && (
            <BannerElement
              content={content}
              cta_text={cta_text}
              bg_color={bg_color}
              text_color={text_color}
            />
          )}
          {/* Simulated page content */}
          <div className="flex-1 p-5">
            <div className="space-y-3">
              <div className="h-6 bg-gray-100 rounded w-48" />
              <div className="h-3 bg-gray-100 rounded w-full" />
              <div className="h-3 bg-gray-100 rounded w-5/6" />
              <div className="h-3 bg-gray-100 rounded w-3/4" />
              <div className="mt-5 h-24 bg-gray-50 rounded-lg border border-gray-100" />
              <div className="h-3 bg-gray-100 rounded w-full" />
              <div className="h-3 bg-gray-100 rounded w-2/3" />
            </div>
          </div>
          {position === "bottom" && (
            <BannerElement
              content={content}
              cta_text={cta_text}
              bg_color={bg_color}
              text_color={text_color}
            />
          )}
        </div>
      </div>
    );
  }

  // Modal - scale preview proportionally
  const widthScale: Record<string, string> = {
    "360": "220px",
    "480": "280px",
    "600": "320px",
    "720": "360px",
  };
  const previewMaxWidth = widthScale[max_width] || "280px";

  return (
    <div className="relative rounded-lg overflow-hidden border border-border">
      <div className="bg-white min-h-[320px] relative">
        {/* Simulated page content (dimmed) */}
        <div className="p-5 opacity-30">
          <div className="space-y-3">
            <div className="h-6 bg-gray-200 rounded w-48" />
            <div className="h-3 bg-gray-200 rounded w-full" />
            <div className="h-3 bg-gray-200 rounded w-5/6" />
            <div className="h-3 bg-gray-200 rounded w-3/4" />
            <div className="mt-5 h-24 bg-gray-100 rounded-lg border border-gray-100" />
            <div className="h-3 bg-gray-200 rounded w-full" />
            <div className="h-3 bg-gray-200 rounded w-2/3" />
          </div>
        </div>
        {/* Modal overlay */}
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center p-4">
          <div
            className="relative rounded-xl shadow-2xl w-full flex flex-col"
            style={{
              backgroundColor: bg_color,
              maxWidth: previewMaxWidth,
              maxHeight: "85%",
            }}
          >
            <button className="absolute top-3 right-3 opacity-80 hover:opacity-100 z-10">
              <X className="w-4 h-4" style={{ color: text_color }} />
            </button>
            <div className="overflow-y-auto p-5 flex-1 min-h-0">
              <ContentRenderer
                content={content}
                textColor={text_color}
                className="text-sm pr-6 leading-relaxed [&_h1]:text-lg [&_h1]:font-bold [&_h1]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:mb-1.5 [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-4 [&_ul]:mb-2 [&_ol]:list-decimal [&_ol]:pl-4 [&_ol]:mb-2 [&_a]:underline [&_strong]:font-bold [&_em]:italic [&_u]:underline"
              />
            </div>
            {cta_text && (
              <div className="px-5 pb-5 pt-2 shrink-0">
                <button
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: text_color,
                    color: bg_color,
                  }}
                >
                  {cta_text}
                  <ExternalLink
                    className="w-3 h-3 inline ml-1 -mt-0.5"
                    style={{ color: bg_color }}
                  />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Width label */}
      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/60 text-white text-[10px] rounded font-mono">
        {max_width}px
      </div>
    </div>
  );
}

function BannerElement({
  content,
  cta_text,
  bg_color,
  text_color,
}: {
  content: string;
  cta_text: string | null;
  bg_color: string;
  text_color: string;
}) {
  return (
    <div
      className="relative flex items-start gap-3 px-4 py-2.5 pr-8 overflow-hidden"
      style={{ backgroundColor: bg_color }}
    >
      <ContentRenderer
        content={content}
        textColor={text_color}
        className="text-xs leading-relaxed flex-1 min-w-0 [&_h1]:text-sm [&_h1]:font-bold [&_h1]:mb-0.5 [&_h2]:text-xs [&_h2]:font-semibold [&_h2]:mb-0.5 [&_h3]:text-xs [&_h3]:font-semibold [&_h4]:text-xs [&_h4]:font-medium [&_p]:mb-0.5 [&_p]:leading-relaxed [&_ul]:list-disc [&_ul]:pl-3 [&_ol]:list-decimal [&_ol]:pl-3 [&_a]:underline [&_strong]:font-bold [&_em]:italic [&_u]:underline"
        truncate
      />
      {cta_text && (
        <button
          className="shrink-0 px-2.5 py-1 rounded text-[11px] font-medium mt-0.5"
          style={{
            backgroundColor: text_color + "22",
            color: text_color,
            border: `1px solid ${text_color}40`,
          }}
        >
          {cta_text}
        </button>
      )}
      <button className="absolute right-2 top-2.5 opacity-70">
        <X className="w-3.5 h-3.5" style={{ color: text_color }} />
      </button>
    </div>
  );
}