import React from "react";
import { Download, Trash2 } from "lucide-react";
import type { ArchiveItem } from "../types/ascii";
import { INK_THEMES } from "../lib/catalog";

interface ArchiveSectionProps {
  items: ArchiveItem[];
  onLoadItem: (item: ArchiveItem) => void;
  onDownloadItem: (item: ArchiveItem) => void;
  onDeleteItem: (id: string) => void;
}

export const ArchiveSection: React.FC<ArchiveSectionProps> = ({
  items,
  onLoadItem,
  onDownloadItem,
  onDeleteItem,
}) => {
  return (
    <section id="arsip" className="max-w-[1280px] mx-auto px-6 md:px-10 py-20 border-t border-[#DDDDD6]">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
        <div>
          <h2 className="font-editorial text-3xl md:text-4xl tracking-tight text-[#141413] text-balance">
            Arsip Karya Lokal
          </h2>
          <p className="text-sm text-[#575750] mt-2 max-w-xl">
            Simpan eksperimen gambar maupun ide liar favorit Anda langsung di peramban untuk dibuka kembali atau diunduh sebagai berkas teks.
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-[#66665E]">
          {items.length} karya tersimpan
        </span>
      </div>

      {items.length === 0 ? (
        <div className="border border-dashed border-[#CFCFC7] py-14 px-6 text-center bg-white/50">
          <p className="font-editorial text-xl text-[#141413] mb-1.5">
            Belum ada karya di arsip Anda
          </p>
          <p className="text-sm text-[#575750] max-w-md mx-auto">
            Setelah merender gambar atau ide liar di Studio, tekan tombol &ldquo;Simpan&rdquo; untuk menyimpannya di sini.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => {
            const theme = INK_THEMES[item.inkTheme] || INK_THEMES.paper;
            const previewLines = item.ascii.split("\n").slice(0, 18).join("\n");
            const dateLabel = new Date(item.createdAt).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });

            return (
              <article key={item.id} className="flex flex-col border-b border-[#DDDDD6] pb-5">
                <button
                  type="button"
                  onClick={() => onLoadItem(item)}
                  className="group relative h-44 w-full overflow-hidden border text-left p-3 mb-3.5 transition-transform duration-200 hover:-translate-y-0.5"
                  style={{
                    backgroundColor: theme.bg,
                    color: theme.fg,
                    borderColor: theme.border,
                  }}
                >
                  <pre
                    className="ascii-stage-text m-0 overflow-hidden"
                    style={{ fontSize: "5.5px", lineHeight: 1.04 }}
                  >
                    {previewLines}
                  </pre>
                </button>

                <div className="flex items-baseline justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onLoadItem(item)}
                    className="font-editorial text-lg text-[#141413] hover:text-[#1D4ED8] transition-colors truncate text-left"
                  >
                    {item.title}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onDownloadItem(item)}
                      className="p-1.5 text-[#575750] hover:text-[#141413] transition-colors"
                      aria-label={`Unduh ${item.title} sebagai teks`}
                      title="Unduh .txt"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      className="p-1.5 text-[#575750] hover:text-[#B91C1C] transition-colors"
                      aria-label={`Hapus ${item.title}`}
                      title="Hapus"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#66665E] mt-1">
                  <span>{item.mode === "idea" ? "Ide Liar" : "Gambar"}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {item.width}×{item.height}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{dateLabel}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
