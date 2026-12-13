import React, { useId, useRef, useState } from 'react';
import { games, loadHashlist, type GameId } from './hashlist';
import { findFiles } from './lookup';
import { LookupResult, type LookupState } from './LookupResult';
import styles from './styles.module.css';

/** Finds the file name of a hash, or the hash of a file name, in the list of known files of one game. */
export function LookupHash(): React.JSX.Element {
  const inputId = useId();
  const [game, setGame] = useState<GameId>(games[0].id);
  const [input, setInput] = useState('');
  const [state, setState] = useState<LookupState>({ status: 'idle' });

  /** The query that is on screen, to repeat when another game is chosen. */
  const shownQuery = useRef('');
  /** Counts the lookups, so that a slow download cannot replace a newer result. */
  const lookupCount = useRef(0);

  async function lookUp(query: string, inGame: GameId): Promise<void> {
    const lookup = ++lookupCount.current;
    const show = (next: LookupState): void => {
      if (lookup === lookupCount.current) setState(next);
    };

    shownQuery.current = query;
    show({ status: 'loading' });
    try {
      show({ status: 'done', files: findFiles(await loadHashlist(inGame), query) });
    } catch (error) {
      show({ status: 'failed', reason: error instanceof Error ? error.message : String(error) });
    }
  }

  function submit(event: React.FormEvent): void {
    event.preventDefault();
    void lookUp(input, game);
  }

  function chooseGame(id: string): void {
    const chosen = games.find((option) => option.id === id);
    if (!chosen) return;
    setGame(chosen.id);
    if (shownQuery.current) void lookUp(shownQuery.current, chosen.id);
  }

  return (
    <section className={styles.panel}>
      <label className={styles.title} htmlFor={inputId}>
        Look up a file name or hash
      </label>
      <form className={styles.form} onSubmit={submit}>
        <select
          className={styles.input}
          aria-label="Game"
          value={game}
          onChange={(event) => chooseGame(event.target.value)}
        >
          {games.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <div className={styles.search}>
          <input
            id={inputId}
            className={styles.input}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Like afBodyMini or 0x04985945"
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
          />
          <button type="submit" className="button button--primary" disabled={input.trim() === ''}>
            Look up
          </button>
        </div>
      </form>
      <LookupResult state={state} />
    </section>
  );
}
