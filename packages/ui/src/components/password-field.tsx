'use client';

import { useState } from 'react';
import { TextField, type TextFieldProps } from './text-field';

/** Password input with a show/hide toggle (keyboard accessible, announces its state). */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={visible ? 'Hide password' : 'Show password'}
          className="rounded-md px-2 py-1 text-xs font-semibold text-forest-800 hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-forest-800"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      }
    />
  );
}
