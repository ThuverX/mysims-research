import React, { useId, useState } from 'react';
import { fnv32, fnv64, formatHash } from './fnv';
import { HashOutput } from './HashOutput';
import styles from './styles.module.css';

/** Hashes text while it is typed. */
export function CreateHash(): React.JSX.Element {
  const inputId = useId();
  const [text, setText] = useState('');
  const [lowercase, setLowercase] = useState(true);

  const hashed = lowercase ? text.toLowerCase() : text;

  return (
    <section className={styles.panel}>
      <label className={styles.title} htmlFor={inputId}>
        Create a hash
      </label>
      <input
        id={inputId}
        className={styles.input}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder="Text, like afBodyMini"
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
      />
      <label className={styles.checkbox}>
        <input type="checkbox" checked={lowercase} onChange={(event) => setLowercase(event.target.checked)} />
        Lowercase the text first, like the games do
      </label>
      <HashOutput label="FNV32" value={text ? formatHash(fnv32(hashed), 32) : undefined} />
      <HashOutput label="FNV64" value={text ? formatHash(fnv64(hashed), 64) : undefined} />
    </section>
  );
}
