import { useRef, type ChangeEvent } from "react";
import { Camera } from "lucide-react";

type FileInputProps = {
  accept?: string;
  value: File | null;
  onChange: (file: File | null) => void;
  label?: string;
  className?: string;
  /** Show the selected file name next to the button */
  showFileName?: boolean;
};

/**
 * File picker that hides the browser-default "No file chosen" / "Choose file"
 * text and renders a Spanish-styled button instead.
 */
export function FileInput({
  accept = "image/*",
  value,
  onChange,
  label = "Elegir archivo",
  className = "",
  showFileName = false,
}: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handle = (e: ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.files?.[0] ?? null);
  };

  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handle}
        className="sr-only"
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-1.5 rounded-2xl bg-canvas px-3 py-2 text-[13px] font-semibold text-ink hover:bg-cream"
      >
        <Camera className="size-4" />
        {label}
      </button>
      {showFileName && value ? (
        <span className="break-words text-[12px] font-semibold text-ink-soft">
          {value.name}
        </span>
      ) : null}
    </span>
  );
}
