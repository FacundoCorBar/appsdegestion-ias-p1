import { forwardRef, InputHTMLAttributes, useCallback } from "react";
import { sanitizeNumeric } from "../utils/format";
import { cn } from "../utils/cn";

interface NumericInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "value"> {
  value: string;
  onChange: (value: string) => void;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  integerOnly?: boolean; // alias de !allowDecimal
}

/**
 * Input que acepta únicamente números (con o sin decimales).
 * Filtra cualquier tecla/caracter no numérico.
 */
export const NumericInput = forwardRef<HTMLInputElement, NumericInputProps>(
  (
    { value, onChange, allowDecimal, allowNegative, integerOnly, className, onKeyDown, ...rest },
    ref
  ) => {
    const dec = integerOnly ? false : (allowDecimal ?? true);

    const handleChange = useCallback(
      (e: React.ChangeEvent<HTMLInputElement>) => {
        const sanitized = sanitizeNumeric(e.target.value, {
          allowDecimal: dec,
          allowNegative: allowNegative ?? false,
        });
        onChange(sanitized);
      },
      [onChange, dec, allowNegative]
    );

    const handleKeyDown = useCallback(
      (e: React.KeyboardEvent<HTMLInputElement>) => {
        // Bloquea ingreso de 'e', '+', y otras teclas problemáticas
        const blocked = ["e", "E", "+"];
        if (blocked.includes(e.key)) {
          e.preventDefault();
          return;
        }
        // Si es integerOnly, bloquea también el punto
        if (integerOnly && e.key === ".") {
          e.preventDefault();
          return;
        }
        onKeyDown?.(e);
      },
      [integerOnly, onKeyDown]
    );

    return (
      <input
        ref={ref}
        type="text"
        inputMode={dec ? "decimal" : "numeric"}
        pattern={dec ? "[0-9]*[.,]?[0-9]*" : "[0-9]*"}
        value={value}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onPaste={(e) => {
          const text = e.clipboardData.getData("text");
          if (!/^\d*(\.\d*)?$/.test(text)) {
            e.preventDefault();
          }
        }}
        className={cn(
          "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100",
          className
        )}
        {...rest}
      />
    );
  }
);

NumericInput.displayName = "NumericInput";
