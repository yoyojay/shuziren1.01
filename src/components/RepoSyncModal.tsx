import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileArchive,
  FolderOpen,
  GitBranch,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import {
  DEFAULT_EMPLOYEES,
  DEFAULT_REPO_NAME,
  DEFAULT_REPO_OWNER,
} from '../data/armoryCatalog';
import {
  fetchGitHubRepoAgents,
  parseLocalVaultFiles,
  parseZipVaultArchive,
  RepoSyncProgress,
} from '../services/repoSync';
import { DigitalEmployee, RepoSourceState } from '../types/armory';

interface RepoSyncModalProps {
  open: boolean;
  repoSource: RepoSourceState;
  onClose: () => void;
  onApplySyncedCatalog: (employees: DigitalEmployee[], nextSource: RepoSourceState) => void;
}

export const RepoSyncModal: React.FC<RepoSyncModalProps> = ({
  open,
  repoSource,
  onClose,
  onApplySyncedCatalog,
}) => {
  const [owner, setOwner] = useState(repoSource.owner);
  const [repo, setRepo] = useState(repoSource.repo);
  const [branch, setBranch] = useState(repoSource.branch);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<RepoSyncProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleGitHubSync = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setProgress(null);
    setError(null);
    setSuccessMsg(null);
    try {
      const result = await fetchGitHubRepoAgents(owner, repo, branch, setProgress);
      onApplySyncedCatalog(result.employees, {
        owner: owner.trim(),
        repo: repo.trim(),
        branch: result.branch,
        sourceLabel: `${owner.trim()}/${repo.trim()}`,
        mode: 'github-live',
        lastSyncedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        itemCount: result.employees.length,
      });
      setSuccessMsg(
        `已成功从 ${owner}/${repo} (${result.branch}) 同步全部 ${result.employees.length} 位数字员工并自动扩展 3D 货架上架。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '同步 GitHub 仓库失败。');
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const handleLocalImport = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setLoading(true);
    setProgress(null);
    setError(null);
    setSuccessMsg(null);
    try {
      const filesArr = Array.from(fileList);
      let parsed: DigitalEmployee[];
      let labelName = '本地数字员工仓库';

      if (filesArr.length === 1 && filesArr[0].name.toLowerCase().endsWith('.zip')) {
        labelName = filesArr[0].name.replace(/\.zip$/i, '');
        parsed = await parseZipVaultArchive(filesArr[0], setProgress);
      } else {
        const firstPath =
          (filesArr[0] as File & { webkitRelativePath?: string }).webkitRelativePath || '';
        labelName = firstPath.includes('/') ? firstPath.split('/')[0] : '本地导入目录';
        parsed = await parseLocalVaultFiles(filesArr, setProgress);
      }

      if (parsed.length === 0) {
        setError('未在所选内容中识别到有效的 .md / .json / .yaml / .txt 数字员工定义文件。');
        return;
      }

      onApplySyncedCatalog(parsed, {
        owner: owner.trim() || DEFAULT_REPO_OWNER,
        repo: labelName,
        branch: 'local',
        sourceLabel: labelName,
        mode: 'local-folder',
        lastSyncedAt: new Date().toLocaleTimeString('zh-CN', { hour12: false }),
        itemCount: parsed.length,
      });
      setSuccessMsg(
        `已成功导入全部 ${parsed.length} 位数字员工并自动扩展 3D 多排通道货架，现在可关闭窗口进入仓库挑选。`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : '解析本地仓库文件失败。');
    } finally {
      setLoading(false);
      setProgress(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (loading) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleLocalImport(e.dataTransfer.files);
    }
  };

  const handleRestoreDefault = () => {
    setOwner(DEFAULT_REPO_OWNER);
    setRepo(DEFAULT_REPO_NAME);
    setBranch('main');
    setError(null);
    onApplySyncedCatalog(DEFAULT_EMPLOYEES, {
      owner: DEFAULT_REPO_OWNER,
      repo: DEFAULT_REPO_NAME,
      branch: 'main',
      sourceLabel: `${DEFAULT_REPO_OWNER}/${DEFAULT_REPO_NAME}`,
      mode: 'default-catalog',
      lastSyncedAt: null,
      itemCount: DEFAULT_EMPLOYEES.length,
    });
    setSuccessMsg(`已恢复 yoyojay/ai-agent-armory 全量 ${DEFAULT_EMPLOYEES.length} 位数字员工货架。`);
  };

  const pct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.loaded / progress.total) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="flex max-h-[92vh] w-[min(660px,100%)] flex-col overflow-hidden rounded-xl border border-white/12 bg-[#11151e] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              全量导入数字员工仓库（无数量上限）
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              支持一次性上架 289+ 全部数字员工至 3D 多排货架，兼容 ZIP 压缩包、本地目录与 GitHub 公开仓库
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭同步窗口"
            className="rounded-lg p-2 text-slate-400 hover:bg-white/8 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Active Repo Summary */}
          <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#161b26] px-4 py-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-slate-400">当前 3D 仓库已上架数据源</div>
              <div className="font-mono text-sm font-medium text-white tabular-nums">
                {repoSource.sourceLabel} · 共 {repoSource.itemCount} 位数字员工
              </div>
            </div>
            <a
              href={`https://github.com/${owner}/${repo}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 text-amber-400 hover:text-amber-300 whitespace-nowrap"
            >
              <span>打开 GitHub</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Live progress bar */}
          {loading && progress && (
            <div className="rounded-lg border border-amber-400/30 bg-amber-950/25 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between text-xs text-amber-200">
                <span>{progress.stage}</span>
                <span className="font-mono tabular-nums">{pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-amber-400 transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-400/30 bg-red-950/40 px-4 py-3 text-xs leading-relaxed text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2.5 rounded-lg border border-emerald-400/30 bg-emerald-950/40 px-4 py-3 text-xs leading-relaxed text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Method 1 (Primary for private 289 repo): Drag & Drop ZIP or Local Folder */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <FileArchive className="h-4 w-4 text-amber-400" />
              <span>方式一（推荐 · 私有仓库秒载 289 位）：导入仓库 ZIP 或本地目录</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              在 GitHub 仓库页点击 <span className="font-mono text-slate-200">Code → Download ZIP</span>，
              将压缩包拖入下方，或直接选择本地克隆的{' '}
              <span className="font-mono text-slate-200">ai-agent-armory-vault</span> 文件夹。
              系统会自动解析所有 <span className="font-mono text-slate-300">.md / SKILL.md / .json / .yaml</span>{' '}
              并自动扩容 3D 货架。
            </p>

            <input
              ref={zipInputRef}
              type="file"
              accept=".zip"
              className="hidden"
              onChange={(e) => handleLocalImport(e.target.files)}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              webkitdirectory=""
              className="hidden"
              onChange={(e) => handleLocalImport(e.target.files)}
            />
            <input
              ref={filesInputRef}
              type="file"
              multiple
              accept=".md,.markdown,.json,.yaml,.yml,.txt,.prompt,.zip"
              className="hidden"
              onChange={(e) => handleLocalImport(e.target.files)}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={handleDrop}
              className={`rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragOver
                  ? 'border-amber-400 bg-amber-500/10'
                  : 'border-white/15 bg-[#0c1017] hover:border-white/25'
              }`}
            >
              <Upload className="mx-auto h-6 w-6 text-amber-400" />
              <p className="mt-2 text-xs font-medium text-slate-200">
                将 <span className="font-mono">ai-agent-armory-vault-main.zip</span> 拖拽到此处，或点击下方按钮导入
              </p>
              <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => zipInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                >
                  <FileArchive className="h-3.5 w-3.5" />
                  <span>导入仓库 .zip 压缩包</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => folderInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-medium text-white hover:bg-white/14 disabled:opacity-50"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  <span>选择本地克隆文件夹</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => filesInputRef.current?.click()}
                  className="rounded-lg border border-white/12 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white disabled:opacity-50"
                >
                  多选文件
                </button>
              </div>
            </div>
          </div>

          {/* Method 2: Live GitHub Public Repo Sync */}
          <form onSubmit={handleGitHubSync} className="border-t border-white/10 pt-5 space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <GitBranch className="h-4 w-4 text-amber-400" />
              <span>方式二：在线拉取 GitHub 公开仓库（支持 1,000+ 文件并发拉取）</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-xs text-slate-400">GitHub 用户名</span>
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">仓库名称</span>
                <input
                  type="text"
                  value={repo}
                  onChange={(e) => setRepo(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-xs text-slate-400">分支</span>
                <input
                  type="text"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  placeholder="main"
                  className="mt-1 w-full rounded-lg border border-white/12 bg-[#0b0e14] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/8 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/14 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? '正在并发拉取...' : '在线同步公开仓库'}</span>
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#0d1118] px-6 py-3.5">
          <button
            type="button"
            onClick={handleRestoreDefault}
            className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>恢复内置演示货架</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-white/8"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
