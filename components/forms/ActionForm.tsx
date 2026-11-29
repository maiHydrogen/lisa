"use client";

import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions";
import type { Input } from "@/lib/writes/input";
import { useAfterWrite } from "./useAfterWrite";

export type Option = { value: string; label: string; group?: string };

export type Field = {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "checkbox" | "textarea";
  options?: Option[];
  /** Only offer options whose group equals the value of this other field. */
  filterBy?: string;
  optional?: boolean;
  /** Starts a new headed group of fields. */
  section?: string;
};

export type FormProps = {
  fields: Field[];
  initial?: Input;
  action: (input: Input) => Promise<ActionResult>;
  submitLabel?: string;
  note?: string;
};

const CONTROL = "w-full rounded border border-line bg-white px-2 py-1.5 text-sm text-navy";

export function ActionForm({
  fields, initial = {}, action, submitLabel = "Save", note, onSaved,
}: FormProps & { onSaved?: () => void }) {
  const [values, setValues] = useState<Input>(initial);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const afterWrite = useAfterWrite();

  const set = (name: string, value: string) => {
    setMessage(null);
    setValues((current) => {
      const next = { ...current, [name]: value };
      // A choice that depended on the old value no longer applies.
      for (const f of fields) if (f.filterBy === name) next[f.name] = "";
      return next;
    });
  };

  function submit(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await action(values);
      if (!result.ok) return setMessage({ error: true, text: result.error });
      setMessage({ error: false, text: "Saved" });
      afterWrite(result.stamp);
      onSaved?.();
    });
  }

  function control(field: Field) {
    const value = values[field.name] ?? "";
    const common = {
      name: field.name,
      className: CONTROL,
      value,
      required: !field.optional,
      onChange: (e: { target: { value: string } }) => set(field.name, e.target.value),
    };
    if (field.type === "select") {
      const options = (field.options ?? []).filter(
        (o) => !field.filterBy || o.group === values[field.filterBy]);
      return (
        <select {...common}>
          <option value="">{field.optional ? "None" : "Choose"}</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
    }
    if (field.type === "textarea") return <textarea {...common} rows={3} />;
    const type = field.type ?? "text";
    return <input {...common} type={type} step={type === "number" ? "any" : undefined} />;
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
      {fields.map((field) => (
        <div key={field.name} className="contents">
          {field.section && <h3 className="mt-2 font-semibold sm:col-span-2">{field.section}</h3>}
          {field.type === "checkbox" ? (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values[field.name] === "on"}
                onChange={(e) => set(field.name, e.target.checked ? "on" : "")}
              />
              {field.label}
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-xs text-muted">
              {field.label}
              {control(field)}
            </label>
          )}
        </div>
      ))}
      {note && <p className="text-xs text-muted sm:col-span-2">{note}</p>}
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-60">
          {pending ? "Saving" : submitLabel}
        </button>
        {message && (
          <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "font-semibold" : "text-muted"}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
