import React from 'react';
import { formatHash } from './fnv';
import type { HashedFile } from './hashlist';
import styles from './styles.module.css';

/** A short part of a name can be in thousands of files. */
const MAX_SHOWN = 50;

export type LookupState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | { readonly status: 'failed'; readonly reason: string }
  | { readonly status: 'done'; readonly files: readonly HashedFile[] };

const MAX_HASH_32 = 0xffffffffn;

function Files({ files }: { readonly files: readonly HashedFile[] }): React.JSX.Element {
  if (files.length === 0) return <>No known file in this game has this name or hash.</>;

  const hidden = files.length - MAX_SHOWN;
  return (
    <>
      <ul className={styles.matches}>
        {files.slice(0, MAX_SHOWN).map(({ name, hash }) => (
          <li key={`${hash} ${name}`}>
            <strong>{name}</strong>
            <small>{formatHash(hash, hash > MAX_HASH_32 ? 64 : 32)}</small>
          </li>
        ))}
      </ul>
      {hidden > 0 && <small>And {hidden.toLocaleString('en')} more.</small>}
    </>
  );
}

function message(state: LookupState): React.ReactNode {
  switch (state.status) {
    case 'idle':
      return null;
    case 'loading':
      return 'Looking…';
    case 'failed':
      return `Could not load the hash list: ${state.reason}.`;
    case 'done':
      return <Files files={state.files} />;
  }
}

export function LookupResult({ state }: { readonly state: LookupState }): React.JSX.Element {
  return (
    <div className={styles.result} aria-live="polite">
      {message(state)}
    </div>
  );
}
