'use client';

import { FormEvent, useState } from 'react';
import styles from '@/app/unicorn.module.css';

interface TagInputProps {
  label: string;
  values: string[];
  placeholder: string;
  onChange: (next: string[]) => void;
  suggestions?: string[];
  helperText?: string;
}

function datalistId(label: string): string {
  return `taginput-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
}

export function TagInput({ label, values, placeholder, onChange, suggestions = [], helperText }: TagInputProps) {
  const [value, setValue] = useState('');
  const listId = datalistId(label);
  const filteredSuggestions = suggestions.filter((item) => !values.includes(item));

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    const next = value.trim();
    if (!next) return;
    if (values.includes(next)) {
      setValue('');
      return;
    }
    onChange([...values, next]);
    setValue('');
  };

  return (
    <div className={styles.fieldGroup}>
      <label className={styles.label}>{label}</label>
      <div className={styles.chipWrap}>
        {values.map((item) => (
          <div key={item} className={styles.chip}>
            <span>{item}</span>
            <button
              type="button"
              className={styles.chipDelete}
              onClick={() => onChange(values.filter((valueItem) => valueItem !== item))}
              aria-label={`Remove ${item}`}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <form className={styles.inlineForm} onSubmit={onAdd}>
        <input
          className={styles.input}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={placeholder}
          list={filteredSuggestions.length ? listId : undefined}
        />
        {filteredSuggestions.length ? (
          <datalist id={listId}>
            {filteredSuggestions.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        ) : null}
        <button type="submit" className={styles.secondaryButton}>
          + Add
        </button>
      </form>
      {helperText ? <p className={styles.reviewLine}>{helperText}</p> : null}
    </div>
  );
}
