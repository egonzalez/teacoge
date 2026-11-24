import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PictogramImage } from "@/components/PictogramImage";

export function SortableSupportItem({ id, text, arasaacId, imagePath, number, onText, onPick, onRemove }: {
  id: string;
  text: string;
  arasaacId: number | null;
  imagePath: string | null;
  number: number | null;
  onText: (text: string) => void;
  onPick: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`relative flex min-w-0 items-center gap-2 rounded-md bg-cream p-2 ${isDragging ? "z-10 ring-2 ring-coral" : ""}`}>
    <Button ref={setActivatorNodeRef} {...attributes} {...listeners} variant="ghost" size="icon" type="button" aria-label={`Mover ${text}`} title="Mover pictograma" className="size-9 shrink-0 touch-none cursor-grab active:cursor-grabbing"><GripVertical className="size-4" /></Button>
    {number !== null && <span className="w-4 shrink-0 text-center text-xs font-bold text-ink-soft">{number}</span>}
    <Button variant="ghost" type="button" onClick={onPick} aria-label={`Cambiar imagen de ${text}`} title="Cambiar pictograma" className="size-12 shrink-0 rounded-md border border-dashed border-border bg-card p-1">
      {arasaacId || imagePath ? <PictogramImage arasaacId={arasaacId} imagePath={imagePath} className="size-full object-contain" /> : <Plus className="size-4 text-ink-soft" />}
    </Button>
    <input value={text} onChange={(e) => onText(e.target.value)} aria-label={`Nombre del pictograma ${text}`} className="min-w-0 flex-1 rounded-md border border-border bg-card px-2 py-2 text-sm" />
    <Button variant="ghost" size="icon" type="button" onClick={onRemove} aria-label={`Quitar ${text}`} className="size-9 shrink-0"><Trash2 className="size-4" /></Button>
  </li>;
}