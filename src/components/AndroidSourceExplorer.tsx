import React, { useState } from 'react';
import JSZip from 'jszip';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import { ANDROID_PROJECT_FILES } from '../data/androidProjectFiles';

export const AndroidSourceExplorer: React.FC = () => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const activeFile = ANDROID_PROJECT_FILES[selectedIndex];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadZip = async () => {
    setDownloading(true);
    try {
      const zip = new JSZip();
      for (const file of ANDROID_PROJECT_FILES) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'VeloDrift-Android-Kotlin-Compose.zip';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="bg-white dark:bg-[#1B1F2A] border border-neutral-200 dark:border-[#2A303E] rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-neutral-200 dark:border-[#2A303E] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl font-semibold text-[#111318] dark:text-[#F3F4F6]">
            VeloDrift Native Android (Kotlin + Jetpack Compose)
          </h2>
          <p className="text-sm text-neutral-500 dark:text-[#939AB0] mt-1">
            Full Android Studio project matching VeloDrift&apos;s clean white canvas, compact black arrows, 1,000-level PRNG, Firebase sync, and AdMob hooks.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadZip}
          disabled={downloading}
          className="px-4 py-2.5 rounded-xl bg-[#111318] dark:bg-[#F3F4F6] hover:opacity-90 text-white dark:text-[#161922] text-sm font-semibold transition-opacity cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          {downloading ? 'Packaging ZIP...' : 'Download Android Project (.zip)'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-[#2A303E] bg-neutral-50 dark:bg-[#161922]/60 p-3 space-y-1">
          {ANDROID_PROJECT_FILES.map((file, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-xs transition-colors cursor-pointer flex items-start gap-2.5 ${
                  active
                    ? 'bg-white dark:bg-[#232836] text-[#111318] dark:text-[#F3F4F6] shadow-xs border border-neutral-200 dark:border-[#303748] font-semibold'
                    : 'text-neutral-500 dark:text-[#939AB0] hover:bg-white/70 dark:hover:bg-[#1F2430]'
                }`}
              >
                <FileCode2
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    active ? 'text-[#111318] dark:text-[#F3F4F6]' : 'text-neutral-400'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate font-mono">{file.title}</div>
                  <div className="text-[11px] text-neutral-500 dark:text-[#939AB0] font-sans font-normal line-clamp-1 mt-0.5">
                    {file.path}
                  </div>
                </div>
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-8 flex flex-col min-w-0">
          <div className="px-5 py-3.5 border-b border-neutral-200 dark:border-[#2A303E] flex items-center justify-between gap-4 bg-white dark:bg-[#1B1F2A]">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-[#111318] dark:text-[#F3F4F6] truncate">
                {activeFile.path}
              </div>
              <p className="text-xs text-neutral-500 dark:text-[#939AB0] mt-0.5 truncate">
                {activeFile.summary}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-[#2E3545] text-xs font-semibold text-[#111318] dark:text-[#F3F4F6] hover:bg-neutral-50 dark:hover:bg-[#252B3B] cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>

          <pre className="p-5 text-xs font-mono leading-relaxed text-[#EAE8E1] bg-[#161922] overflow-auto max-h-[560px] flex-1">
            <code>{activeFile.content}</code>
          </pre>
        </div>
      </div>
    </div>
  );
};
