import type { ReactNode } from "react";

interface FieldLabelProps {
  children: ReactNode;
  /** When true, show the shared required marker (red asterisk) after the label. */
  required?: boolean;
}

/**
 * Shared label piece for form fields. Renders the label text and, when the
 * field is required, a trailing red asterisk marker sourced from the design
 * system's danger token (never a per-form hex). The `*` glyph is hidden from
 * assistive technology and paired with a visually-hidden "obligatori" so
 * requiredness is not conveyed by colour alone. Optional fields carry no marker.
 */
export function FieldLabel({ children, required = false }: FieldLabelProps) {
  return (
    <span>
      {children}
      {required && (
        <>
          <span aria-hidden="true" className="ml-0.5 text-destructive">
            *
          </span>
          <span className="sr-only"> (obligatori)</span>
        </>
      )}
    </span>
  );
}
