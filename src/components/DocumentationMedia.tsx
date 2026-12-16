import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Paperclip,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import { isSafeFileUrl, parseAttachmentMeta } from '../lib/crypto';

interface DocumentationThumbProps {
  photoUrl: string;
  alt: string;
  onClick?: () => void;
  className?: string;
}

export const DocumentationThumb: React.FC<DocumentationThumbProps> = ({
  photoUrl,
  alt,
  onClick,
  className = 'w-24 h-16',
}) => {
  const [imgError, setImgError] = useState(false);
  const meta = parseAttachmentMeta(photoUrl);

  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  if (meta.kind === 'svg') {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} rounded-lg border border-emerald-200 bg-emerald-50/70 p-2 text-left flex flex-col justify-between hover:border-emerald-400 transition-colors cursor-pointer shrink-0`}
        title={`Pratinjau bukti: ${alt}`}
      >
        <FileCheck2 className="w-4 h-4 text-emerald-700 shrink-0" />
        <span className="text-[10px] font-medium text-emerald-900 line-clamp-2 leading-tight">
          {meta.fileName}
        </span>
      </button>
    );
  }

  if (!isSafeFileUrl(meta.cleanUrl)) {
    return (
      <div
        className={`${className} rounded-lg border border-slate-200 bg-slate-100 flex flex-col items-center justify-center gap-1 text-slate-400 shrink-0`}
      >
        <Paperclip className="w-4 h-4" />
        <span className="text-[10px]">Bukti</span>
      </div>
    );
  }

  if (meta.kind === 'pdf' || meta.kind === 'document' || imgError) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} rounded-lg border border-sky-200 bg-sky-50/70 p-1.5 text-left flex flex-col justify-between hover:border-sky-400 transition-colors cursor-pointer shrink-0`}
        title={`Lihat berkas: ${meta.fileName}`}
      >
        <div className="flex items-center justify-between gap-1">
          <FileText className="w-3.5 h-3.5 text-sky-700 shrink-0" />
          <span className="text-[9px] font-mono font-bold text-sky-800 uppercase">
            {meta.extension || 'FILE'}
          </span>
        </div>
        <span className="text-[10px] font-medium text-slate-800 truncate leading-tight">
          {meta.fileName}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={`${className} rounded-lg border border-slate-200 overflow-hidden bg-slate-100 hover:opacity-90 transition-opacity cursor-pointer shrink-0`}
      title={`Perbesar foto ${meta.fileName || alt}`}
    >
      <img
        src={meta.cleanUrl}
        alt={meta.fileName || alt}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-full h-full object-cover"
      />
    </button>
  );
};

interface PhotoPreviewModalProps {
  isOpen: boolean;
  photoUrl: string;
  title: string;
  caption: string;
  onClose: () => void;
}

export const PhotoPreviewModal: React.FC<PhotoPreviewModalProps> = ({
  isOpen,
  photoUrl,
  title,
  caption,
  onClose,
}) => {
  const { schoolIdentity } = useSimon();
  const [imgError, setImgError] = useState(false);
  const meta = parseAttachmentMeta(photoUrl);

  useEffect(() => {
    setImgError(false);
  }, [photoUrl]);

  if (!isOpen) return null;

  const isSvgCard = meta.kind === 'svg';
  const [svgTitle, svgSub] = isSvgCard
    ? photoUrl.replace('svg-preview:', '').split('|')
    : ['', ''];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-modal-title"
    >
      <div
        className="bg-white rounded-xl max-w-2xl w-full overflow-hidden border border-slate-200 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3
              id="photo-modal-title"
              className="font-display font-bold text-sm text-slate-900 truncate"
            >
              {title}
            </h3>
            {meta.fileName && !isSvgCard && (
              <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                Berkas: {meta.fileName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup pratinjau"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 bg-slate-950 flex items-center justify-center min-h-[260px] max-h-[70vh] overflow-auto">
          {isSvgCard ? (
            <div className="w-full max-w-lg rounded-xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 p-8 text-white space-y-4">
              <div className="flex items-center justify-between text-xs text-emerald-300">
                <span>Arsip Dokumentasi Tupoksi Dapodik</span>
                <span className="font-mono">
                  {schoolIdentity.short_name || schoolIdentity.school_name}
                </span>
              </div>
              <div className="pt-2 space-y-1.5">
                <h4 className="font-display text-lg font-bold text-white">
                  {svgTitle}
                </h4>
                <p className="text-sm text-slate-300">{svgSub}</p>
              </div>
              <div className="pt-4 border-t border-white/10 flex items-center gap-2 text-xs text-emerald-200">
                <FileCheck2 className="w-4 h-4" />
                <span>Unggah file atau foto baru untuk memperbarui lampiran bukti</span>
              </div>
            </div>
          ) : !isSafeFileUrl(meta.cleanUrl) ? (
            <div className="text-center text-slate-400 space-y-2 py-8">
              <ImageIcon className="w-8 h-8 mx-auto" />
              <p className="text-xs">Lampiran tidak dapat dimuat dari tautan ini.</p>
            </div>
          ) : meta.kind === 'pdf' ? (
            <iframe
              src={meta.cleanUrl}
              title={meta.fileName}
              className="w-full h-[55vh] rounded-lg bg-white"
            />
          ) : meta.kind === 'image' && !imgError ? (
            <img
              src={meta.cleanUrl}
              alt={meta.fileName || caption}
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="max-w-full max-h-[60vh] rounded-lg object-contain"
            />
          ) : (
            <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 p-6 text-center text-white space-y-4">
              <div className="w-12 h-12 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold break-all">{meta.fileName}</p>
                <p className="text-xs text-slate-400">
                  Format berkas: {meta.extension || 'Dokumen'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <a
                  href={meta.cleanUrl}
                  download={meta.fileName}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh Berkas</span>
                </a>
                <a
                  href={meta.cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka di Tab Baru</span>
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
          <span className="truncate">{caption}</span>
          <div className="flex items-center gap-2 shrink-0">
            {!isSvgCard && isSafeFileUrl(meta.cleanUrl) && (
              <a
                href={meta.cleanUrl}
                download={meta.fileName}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-900 font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
