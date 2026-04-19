"use client";

import { cn } from "@/lib/cn";

export interface Option {
  id: string;
  name: string;
}

export function MultiSelect({
  options,
  selected,
  onChange,
  label,
}: {
  options: Option[];
  selected: string[];
  onChange: (ids: string[]) => void;
  label?: string;
}) {
  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  }

  return (
    <div className="space-y-1">
      {label && <div className="text-sm font-medium text-slate-700">{label}</div>}
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const active = selected.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => toggle(opt.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                active
                  ? "border-brand-500 bg-brand-50 text-brand-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
              )}
            >
              {opt.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
