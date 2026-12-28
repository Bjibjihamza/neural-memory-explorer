export interface Option<T> {
  value: T;
  label: string;
  missing?: string;
}

export function Choice<T extends string | number>(props: { legend: string; hint?: string; name: string; value: T; options: Option<T>[]; onChange: (value: T) => void }) {
  return (
    <fieldset className={`choice ${props.name}`}>
      <legend>{props.legend}{props.hint && <small>{props.hint}</small>}</legend>
      <div className="options">
        {props.options.map((o) => (
          <label key={o.value} title={o.missing} className={o.missing ? "missing" : undefined}>
            <input type="radio" name={props.name} checked={o.value === props.value} disabled={!!o.missing} onChange={() => props.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
