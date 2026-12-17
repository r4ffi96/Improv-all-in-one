import { useCallback, useEffect, useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.jsx';
import { CURRICULUM } from '../data/curriculum.js';
import {
  addSession, curriculumStats, removeSession, topicStatus, updateSession, visibleSessions,
} from '../lib/curriculum.js';
import { todayISO } from '../export/docModel.js';
import { exportDocument } from '../export/index.js';
import { buildTopicsReport } from '../export/builders.js';
import { CheckBox, Meter } from '../components/ui.jsx';
import { IconChevron, IconClose, IconDownload, IconPlus } from '../components/Icons.jsx';

const STATUS_TAG = {
  played: { label: 'played', cls: 'tag--good' },
  planned: { label: 'planned', cls: 'tag--gold' },
  open: { label: 'open', cls: '' },
};

/*
 * Subcomponents live at module scope on purpose: defined inside Topics they
 * would remount on every background re-render (sync tick, toast) and drop
 * the focus of the field being typed in.
 */

function SessionRow({ topicId, index, session, onChange, onRemove }) {
  const base = `t-${topicId}-${index}`;
  return (
    <div className={`topic-sess${session.done ? ' is-done' : ''}`}>
      <div className="topic-sess__check">
        <CheckBox
          checked={session.done}
          onChange={(v) => onChange(topicId, session.id, { done: v })}
          ariaLabel={session.done ? 'Mark as not played' : 'Mark as played'}
        />
        {session.done ? (
          <input
            id={`${base}-date`}
            type="date"
            className="topic-sess__date"
            value={session.date}
            aria-label="Date played"
            onChange={(e) => {
              if (e.target.value) onChange(topicId, session.id, { date: e.target.value });
            }}
          />
        ) : (
          <span className="small muted">not yet</span>
        )}
        <button
          type="button"
          className="btn btn--ghost btn--icon topic-sess__rm"
          aria-label="Remove session"
          onClick={() => onRemove(topicId, session.id)}
        >
          <IconClose />
        </button>
      </div>
      <div className="topic-sess__fields">
        <label className="topic-fld" htmlFor={`${base}-trainer`}>
          <span>Trainer</span>
          <input
            id={`${base}-trainer`}
            className="input"
            placeholder="Who coaches"
            value={session.trainer}
            onChange={(e) => onChange(topicId, session.id, { trainer: e.target.value })}
          />
        </label>
        <label className="topic-fld" htmlFor={`${base}-focus`}>
          <span>Focus</span>
          <input
            id={`${base}-focus`}
            className="input"
            placeholder="Angle on the topic"
            value={session.focus}
            onChange={(e) => onChange(topicId, session.id, { focus: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

function TopicCard({ topic, curriculum, onChange, onRemove, onAgain }) {
  const sessions = visibleSessions(curriculum, topic.id);
  const status = topicStatus(sessions);
  const playedCount = sessions.filter((s) => s.done).length;
  const tag = STATUS_TAG[status];
  return (
    <div className={`topic-card topic-card--${status}`}>
      <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <div className="bold" style={{ flex: 1, minWidth: 0 }}>{topic.name}</div>
        <span className={`tag ${tag.cls}`}>
          {tag.label}{playedCount > 1 ? ` ×${playedCount}` : ''}
        </span>
      </div>
      <div className="stack-sm" style={{ marginTop: 10 }}>
        {sessions.map((s, i) => (
          // Keyed by position: the blank placeholder row becomes a saved
          // session with a new id on the first keystroke, and keying by id
          // would remount the input and lose focus.
          <SessionRow
            key={i}
            topicId={topic.id}
            index={i}
            session={s}
            onChange={onChange}
            onRemove={onRemove}
          />
        ))}
      </div>
      <button type="button" className="btn btn--sm topic-again" onClick={() => onAgain(topic.id)}>
        <IconPlus /> Play again
      </button>
    </div>
  );
}

function CategoryBlock({ category, stats, open, onToggle, curriculum, onChange, onRemove, onAgain }) {
  return (
    <div className="disclosure">
      <button
        type="button"
        className={`disclosure__btn${open ? ' is-open' : ''}`}
        onClick={() => onToggle(category.id)}
        aria-expanded={open}
      >
        <IconChevron className="chev" />
        <span className="bold" style={{ flex: 1, minWidth: 0 }}>{category.name}</span>
        <span className="topic-mini"><Meter value={stats.played} max={stats.total} tone="good" /></span>
        <span className="small muted tabnum">{stats.played}/{stats.total}</span>
      </button>
      {open ? (
        <div className="disclosure__body stack-sm">
          {category.topics.map((t) => (
            <TopicCard
              key={t.id}
              topic={t}
              curriculum={curriculum}
              onChange={onChange}
              onRemove={onRemove}
              onAgain={onAgain}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function Topics({ setSubtitle }) {
  const { state, patch, showToast } = useApp();
  const curriculum = state.curriculum;
  const [open, setOpen] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);

  const stats = useMemo(() => curriculumStats(curriculum), [curriculum]);

  useEffect(() => {
    setSubtitle(`${stats.played} of ${stats.total} topics played`);
    return () => setSubtitle('');
  }, [setSubtitle, stats.played, stats.total]);

  const apply = useCallback((fn) => {
    patch((prev) => ({ curriculum: fn(prev.curriculum) }));
  }, [patch]);

  const onChange = useCallback((topicId, sessionId, change) => {
    apply((c) => updateSession(c, topicId, sessionId, change, todayISO()));
  }, [apply]);
  const onRemove = useCallback((topicId, sessionId) => {
    apply((c) => removeSession(c, topicId, sessionId));
  }, [apply]);
  const onAgain = useCallback((topicId) => {
    apply((c) => addSession(c, topicId));
  }, [apply]);

  const toggle = useCallback((id) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const doExport = async () => {
    setExporting(true);
    try {
      await exportDocument(buildTopicsReport(curriculum), 'pdf');
    } catch (err) {
      showToast(`Export failed: ${err.message}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="stack">
      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="bold">{stats.played} / {stats.total} topics played</span>
          <span className="small muted">{Math.round((stats.played / stats.total) * 100)}%</span>
        </div>
        <div style={{ marginTop: 10 }}><Meter value={stats.played} max={stats.total} /></div>
        <p className="small muted" style={{ marginBottom: 0 }}>
          Tick a session when you have played it: today&apos;s date is filled in and can be
          changed. Add a trainer and focus to plan an evening. Play again adds another
          session under the same topic.
        </p>
        <div className="row" style={{ marginTop: 12 }}>
          <button type="button" className="btn btn--sm" onClick={() => setOpen(new Set(CURRICULUM.map((c) => c.id)))}>
            Expand all
          </button>
          <button type="button" className="btn btn--sm" onClick={() => setOpen(new Set())}>
            Collapse all
          </button>
          <button type="button" className="btn btn--sm btn--primary" disabled={exporting} onClick={doExport}>
            <IconDownload /> {exporting ? 'Generating…' : 'PDF'}
          </button>
        </div>
      </div>

      {CURRICULUM.map((c) => (
        <CategoryBlock
          key={c.id}
          category={c}
          stats={stats.perCategory[c.id]}
          open={open.has(c.id)}
          onToggle={toggle}
          curriculum={curriculum}
          onChange={onChange}
          onRemove={onRemove}
          onAgain={onAgain}
        />
      ))}
    </div>
  );
}
