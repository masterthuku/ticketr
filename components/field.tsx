export const control =
  "w-full rounded-xl border bg-card px-3.5 py-2.5 text-sm shadow-xs transition focus:border-primary focus:ring-4 focus:ring-primary/15 focus:outline-none";

export function Field({ label, area, ...props }:
  React.InputHTMLAttributes<HTMLInputElement> & { label: string; area?: boolean }) {
  return (
    <label className="space-y-1 text-sm font-medium">
      <span>{label}</span>
      {area
        ? <textarea name={props.name} required={props.required} defaultValue={props.defaultValue} rows={4} className={control} />
        : <input {...props} className={control} />}
    </label>
  );
}

/** Formats a date for datetime-local inputs, in Nairobi time. */
export const local = (d?: Date | null) =>
  d ? new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16) : "";