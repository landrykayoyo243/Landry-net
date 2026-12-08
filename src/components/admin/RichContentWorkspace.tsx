import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { BloggerToolbar, type EditorMode } from "./BloggerToolbar";
import { WysiwygEditor } from "./WysiwygEditor";
import { HtmlCodeEditor } from "./HtmlCodeEditor";
import { MediaLibraryDialog, type MediaInsertPayload } from "./MediaLibraryDialog";
import { LinkInsertDialog, TableInsertDialog, VideoInsertDialog } from "./EditorModals";
import { formatHtml } from "@/lib/formatHtml";
import { toast } from "sonner";

export interface RichContentWorkspaceProps {
  htmlContent: string;
  onChangeHtml: (html: string) => void;
  mode: EditorMode;
  onModeChange: (mode: EditorMode) => void;
  editorInstance: Editor | null;
  onEditorReady: (editor: Editor | null) => void;
  placeholder?: string;
  existingMedia?: Array<{ url: string; alt?: string }>;
}

/**
 * Éditeur de contenu riche modulaire (style Word + bascule HTML + bibliothèque médias).
 * Réutilisable pour les Projets, le Blog ou tout autre module éditorial.
 */
export function RichContentWorkspace({
  htmlContent,
  onChangeHtml,
  mode,
  onModeChange,
  editorInstance,
  onEditorReady,
  placeholder = "Rédigez votre contenu ici...",
  existingMedia = [],
}: RichContentWorkspaceProps) {
  const [showMediaDialog, setShowMediaDialog] = useState(false);
  const [showLinkDialog, setShowLinkDialog] = useState(false);
  const [showVideoDialog, setShowVideoDialog] = useState(false);
  const [showTableDialog, setShowTableDialog] = useState(false);

  const handleModeSwitch = (nextMode: EditorMode) => {
    if (nextMode === mode) return;
    if (nextMode === "html" && editorInstance) {
      onChangeHtml(formatHtml(editorInstance.getHTML()));
    }
    onModeChange(nextMode);
  };

  const handleInsertMedia = (media: MediaInsertPayload) => {
    if (mode === "wysiwyg" && editorInstance) {
      editorInstance.chain().focus().setImage({ src: media.url, alt: media.alt }).run();
    } else {
      const imgTag = `<figure>\n  <img\n    src="${media.url}"\n    alt="${media.alt || ""}"\n  />${
        media.caption ? `\n  <figcaption>${media.caption}</figcaption>` : ""
      }\n</figure>`;
      onChangeHtml(htmlContent ? `${htmlContent}\n\n${imgTag}` : imgTag);
    }
    toast.success("Média inséré.");
  };

  const handleInsertVideo = (url: string) => {
    let embedUrl = url.trim();
    const ytMatch = embedUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&?/]+)/);
    if (ytMatch?.[1]) {
      embedUrl = `https://www.youtube.com/embed/${ytMatch[1]}`;
    } else {
      const vimeoMatch = embedUrl.match(/vimeo\.com\/(\d+)/);
      if (vimeoMatch?.[1]) {
        embedUrl = `https://player.vimeo.com/video/${vimeoMatch[1]}`;
      }
    }

    if (mode === "wysiwyg" && editorInstance) {
      editorInstance
        .chain()
        .focus()
        .setYoutubeVideo({ src: embedUrl, width: 640, height: 360 })
        .run();
    } else {
      const iframe = `<div class="video-embed"><iframe src="${embedUrl}" width="640" height="360" allowfullscreen></iframe></div>`;
      onChangeHtml(htmlContent ? `${htmlContent}\n\n${iframe}` : iframe);
    }
  };

  const handleInsertTable = (rows: number, cols: number) => {
    if (mode === "wysiwyg" && editorInstance) {
      editorInstance.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
    } else {
      const header = `<tr>${Array.from({ length: cols }, (_, i) => `<th>Colonne ${i + 1}</th>`).join("")}</tr>`;
      const bodyRows = Array.from(
        { length: Math.max(1, rows - 1) },
        () => `<tr>${Array.from({ length: cols }, () => "<td>Donnée</td>").join("")}</tr>`,
      ).join("\n    ");
      const tableHtml = `<table>\n  <thead>\n    ${header}\n  </thead>\n  <tbody>\n    ${bodyRows}\n  </tbody>\n</table>`;
      onChangeHtml(htmlContent ? `${htmlContent}\n\n${tableHtml}` : tableHtml);
    }
  };

  const handleInsertLink = (url: string, text?: string) => {
    if (mode === "wysiwyg" && editorInstance) {
      if (text) {
        editorInstance
          .chain()
          .focus()
          .insertContent(`<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`)
          .run();
      } else {
        editorInstance.chain().focus().setLink({ href: url }).run();
      }
    } else {
      const linkTag = `<a href="${url}" target="_blank" rel="noopener noreferrer">${text || url}</a>`;
      onChangeHtml(htmlContent ? `${htmlContent} ${linkTag}` : linkTag);
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="bg-card border-b border-border/60 shrink-0">
        <BloggerToolbar
          editor={editorInstance}
          mode={mode}
          onModeChange={handleModeSwitch}
          onOpenImageModal={() => setShowMediaDialog(true)}
          onOpenLinkModal={() => setShowLinkDialog(true)}
          onOpenVideoModal={() => setShowVideoDialog(true)}
          onOpenTableModal={() => setShowTableDialog(true)}
        />
      </div>

      <div className="flex-1 overflow-y-auto bg-card">
        {mode === "wysiwyg" ? (
          <WysiwygEditor
            initialHtml={htmlContent}
            onChange={onChangeHtml}
            onEditorReady={onEditorReady}
            placeholder={placeholder}
          />
        ) : (
          <HtmlCodeEditor
            value={htmlContent}
            onChange={onChangeHtml}
            onFormat={() => onChangeHtml(formatHtml(htmlContent))}
          />
        )}
      </div>

      <MediaLibraryDialog
        open={showMediaDialog}
        onClose={() => setShowMediaDialog(false)}
        onInsert={handleInsertMedia}
        existingMedia={existingMedia}
      />
      <LinkInsertDialog
        open={showLinkDialog}
        onClose={() => setShowLinkDialog(false)}
        onConfirm={handleInsertLink}
        initialUrl={editorInstance?.getAttributes("link")?.["href"] ?? ""}
        onRemove={() => editorInstance?.chain().focus().unsetLink().run()}
      />
      <VideoInsertDialog
        open={showVideoDialog}
        onClose={() => setShowVideoDialog(false)}
        onConfirm={handleInsertVideo}
      />
      <TableInsertDialog
        open={showTableDialog}
        onClose={() => setShowTableDialog(false)}
        onConfirm={handleInsertTable}
      />
    </div>
  );
}
