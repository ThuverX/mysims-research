import React, { useEffect, useState } from 'react';
import styles from './styles.module.css';

const COPIED_MESSAGE_MS = 1500;

interface HashOutputProps {
  readonly label: string;
  /** Undefined while there is nothing to hash. */
  readonly value: string | undefined;
}

/** One line with a hash and a button to copy it. */
export function HashOutput({ label, value }: HashOutputProps): React.JSX.Element {
  const [copied, setCopied] = useState<string>();

  useEffect(() => {
    if (copied === undefined) return undefined;
    const timer = setTimeout(() => setCopied(undefined), COPIED_MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy(hash: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(hash);
      setCopied(hash);
    } catch {
      // The browser refused. The hash can still be selected and copied by hand.
    }
  }

  return (
    <div className={styles.output}>
      <span className={styles.outputLabel}>{label}</span>
      <code className={styles.outputValue}>{value ?? '–'}</code>
      <button
        type="button"
        className="button button--secondary button--sm"
        aria-label={`Copy the ${label} hash`}
        disabled={value === undefined}
        onClick={() => value !== undefined && void copy(value)}
      >
        {copied !== undefined && copied === value ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
