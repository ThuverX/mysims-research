import React from 'react';
import { CreateHash } from './CreateHash';
import { LookupHash } from './LookupHash';
import styles from './styles.module.css';

/** Makes FNV hashes, and looks up the known file names of the games and their hashes. */
export function FnvTool(): React.JSX.Element {
  return (
    <div className={styles.tool}>
      <CreateHash />
      <LookupHash />
    </div>
  );
}
