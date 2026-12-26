import { memo, useEffect, useRef, useState } from "react";
import { msg } from "../../shared/i18n";
import type { OpenedFile } from "../files/fileAccess";
import { formatOfName } from "../files/localFile";
import { pickFolder, selectedFolder, type Entry, type Folder } from "../files/fileTree";
import { ChevronDownIcon, ChevronRightIcon, FileIcon, OpenIcon, TableIcon } from "../components/icons";
import { SectionToggle } from "./SectionToggle";

// ドラッグ中にファイル名や内容を他のアプリへ渡さず、ドロップ時にだけ読む。
export const VIEWER_DRAG = "application/x-bluut-viewer-entry";
export type ViewerFile = Extract<Entry, { open: unknown }>;
type DragProps = { onDragFile: (entry: ViewerFile | null) => void };
type Props = DragProps & { onOpen: (read: ViewerFile["open"]) => Promise<void> };

function FolderView({ folder, onOpen, onDragFile, depth = 0 }: Props & { folder: Folder; depth?: number }) {
  const [expanded, setExpanded] = useState(depth === 0);
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!expanded || entries) return;
    let active = true;
    folder.list().then(
      (items) => { if (active) setEntries(items); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; };
  }, [expanded, entries, folder]);

  return (
    <>
      <button type="button" className="file-entry" aria-expanded={expanded} title={folder.name}
        style={{ paddingLeft: Math.min(depth, 5) * 12 + 4 }}
        onClick={() => { setFailed(false); setExpanded(!expanded); }}>
        {expanded ? <ChevronDownIcon size={14} /> : <ChevronRightIcon size={14} />}
        <span>{folder.name}</span>
      </button>
      <div hidden={!expanded} aria-busy={expanded && !entries && !failed}>
        {failed && <p role="alert" className="sidebar-empty">{msg.app.folderError}</p>}
        {entries?.length === 0 && <p className="sidebar-empty">{msg.app.noFiles}</p>}
        {entries?.map((entry) => "list" in entry ? (
          <FolderView key={entry.name} folder={entry} onOpen={onOpen} onDragFile={onDragFile} depth={depth + 1} />
        ) : (
          <button key={entry.name} type="button" className="file-entry" title={entry.name}
            style={{ paddingLeft: Math.min(depth + 1, 6) * 12 + 4 }}
            draggable={formatOfName(entry.name) !== "bluut"}
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "copy";
              event.dataTransfer.setData(VIEWER_DRAG, "import");
              onDragFile(entry);
            }}
            onDragEnd={() => onDragFile(null)}
            onClick={(event) => {
              event.currentTarget.focus();
              // キーボード・支援技術は1回で開く。
              if (event.detail === 0) void onOpen(entry.open);
            }}
            onDoubleClick={() => void onOpen(entry.open)}>
            <TableIcon size={14} /><span>{entry.name}</span>
          </button>
        ))}
      </div>
    </>
  );
}

// 表のスクロールやセルの選択で一覧全体を描き直さない。表示言語の変更には追従する。
export const FileViewer = memo(function FileViewer({ onOpen, onDragFile }: DragProps & {
  onOpen: (picked: OpenedFile) => Promise<void>;
  locale: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const [root, setRoot] = useState<{ folder: Folder; revision: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [alternate, setAlternate] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pending = useRef(false);

  async function open(read: () => Promise<OpenedFile>) {
    if (pending.current) return;
    pending.current = true;
    setFailed(false);
    try {
      await onOpen(await read());
    } catch {
      setFailed(true);
    } finally {
      pending.current = false;
    }
  }

  function show(folder: Folder) {
    setAlternate(false);
    setRoot((prev) => ({ folder, revision: (prev?.revision ?? 0) + 1 }));
    setExpanded(true);
    setFailed(false);
  }

  async function choose() {
    try {
      const picked = pickFolder();
      if (picked) show(await picked);
      else input.current?.click();
    } catch (error) {
      // 保護された場所の選択とキャンセルは同じ AbortError。別の選択画面は自動で開かない。
      setAlternate(true);
      setFailed(!(error instanceof DOMException && error.name === "AbortError"));
      setExpanded(true);
    }
  }

  return (
    <div className="file-viewer">
      <div className="sidebar-heading">
        <SectionToggle expanded={expanded} onToggle={() => setExpanded(!expanded)}>
          <FileIcon />{msg.ribbon.tabs.file}
        </SectionToggle>
        <button type="button" className="btn icon" title={msg.app.chooseFolder}
          aria-label={msg.app.chooseFolder} onClick={choose}>
          <OpenIcon size={16} />
        </button>
      </div>
      <input type="file" hidden multiple ref={input} {...{ webkitdirectory: "" }}
        onChange={(event) => {
          const folder = selectedFolder(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = "";
          if (folder) show(folder);
        }} />
      <div className="file-tree" hidden={!expanded}>
        {failed && <p role="alert" className="sidebar-empty">{msg.app.folderError}</p>}
        {!root && !alternate && <p className="sidebar-empty">{msg.app.noFolder}</p>}
        {alternate && (
          <button type="button" className="file-entry" onClick={() => input.current?.click()}>
            {msg.app.chooseFolderAlternate}
          </button>
        )}
        {root && (
          <div key={root.revision} className="file-entries">
            <FolderView folder={root.folder} onOpen={open} onDragFile={onDragFile} />
          </div>
        )}
      </div>
    </div>
  );
});
