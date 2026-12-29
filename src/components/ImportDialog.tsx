"use client";

import { useEffect, useRef } from "react";
import type { ImportResult } from "@/lib/geojson-io";

const MAX_LISTED = 100;

interface ImportDialogProps {
  fileName: string;
  result: ImportResult;
  currentCount: number;
  onConfirm: () => void;
  onClose: () => void;
}

export function ImportDialog({
  fileName,
  result,
  currentCount,
  onConfirm,
  onClose,
}: ImportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { features, issues } = result;
  const skipped = issues.filter((i) => i.level === "error" && i.index !== null).length;
  const canImport = features.length > 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="import-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="m-auto w-full max-w-xl space-y-3 rounded-lg p-5 text-sm shadow-xl backdrop:bg-black/40"
    >
      <h2 id="import-title" className="break-all text-lg font-semibold">
        Nhập {fileName}
      </h2>
      <p>
        {canImport
          ? `Đọc được ${features.length} đối tượng, bỏ qua ${skipped} đối tượng lỗi.`
          : "Không có đối tượng nào dùng được. Dữ liệu hiện tại được giữ nguyên."}
      </p>
      {issues.length > 0 && (
        <ul className="max-h-64 divide-y divide-neutral-200 overflow-auto rounded border border-neutral-300">
          {issues.slice(0, MAX_LISTED).map((issue, position) => (
            <li key={position} className="px-3 py-2">
              <span className={issue.level === "error" ? "text-red-800" : "text-amber-800"}>
                {issue.level === "error" ? "Lỗi" : "Cảnh báo"}
              </span>
              {issue.index !== null && `, đối tượng thứ ${issue.index + 1}`}
              {issue.id && ` (id: ${issue.id})`}: {issue.message}
            </li>
          ))}
          {issues.length > MAX_LISTED && (
            <li className="px-3 py-2">Và {issues.length - MAX_LISTED} dòng khác.</li>
          )}
        </ul>
      )}
      {canImport && (
        <p>
          {currentCount} đối tượng đang có trên bản đồ sẽ bị thay bằng dữ liệu trong file. Nếu cần giữ,
          hãy đóng và bấm Xuất trước.
        </p>
      )}
      <div className="flex gap-2">
        {canImport && (
          <button type="button" className="btn btn-primary" onClick={onConfirm}>
            Thay dữ liệu
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>Đóng</button>
      </div>
    </dialog>
  );
}
