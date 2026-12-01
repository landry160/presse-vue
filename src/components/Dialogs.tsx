"use client";
import { Trash2 } from "lucide-react";
import { Modal } from "./Modal";

export function ConfirmDialog({ title, message, confirmLabel, onCancel, onConfirm }: {
  title: string; message: string; confirmLabel: string; onCancel: () => void; onConfirm: () => void;
}) {
  return (
    <Modal onClose={onCancel} label={title} width="sm:max-w-sm">
      <div className="w-10 h-10 rounded-md bg-danger-soft text-danger flex items-center justify-center">
        <Trash2 className="w-5 h-5" />
      </div>
      <h3 className="mt-4 text-lg font-semibold tracking-tight">{title}</h3>
      <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed break-words">{message}</p>
      <div className="mt-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button onClick={onCancel} className="btn btn-secondary">Annuler</button>
        <button data-autofocus onClick={onConfirm} className="btn btn-danger">{confirmLabel}</button>
      </div>
    </Modal>
  );
}
