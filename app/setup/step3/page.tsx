'use client';

import { useEffect, useState } from 'react';
import { StepLayout } from '@/app/components/StepLayout';
import { callApi } from '@/app/components/apiClient';
import { DEFAULT_SETUP, loadSetup, saveSetup } from '@/app/components/setupStorage';
import styles from '@/app/unicorn.module.css';

interface NotionConnectData {
  connected?: boolean;
}

interface CreateTemplateData {
  dbId?: string;
  databaseId?: string;
  columns?: string[];
}

type ValidationState = 'valid' | 'invalid' | 'missing' | 'unknown';

function validationLabel(type: 'token' | 'database', state: ValidationState): string {
  if (type === 'token') {
    if (state === 'valid') return 'Token: valid ✓';
    if (state === 'invalid') return 'Token: invalid';
    if (state === 'missing') return 'Token: missing';
    return 'Token: not checked';
  }

  if (state === 'valid') return 'Database ID: valid ✓';
  if (state === 'invalid') return 'Database ID: invalid';
  if (state === 'missing') return 'Database ID: missing';
  return 'Database ID: not checked';
}

function validationClassName(state: ValidationState): string {
  if (state === 'valid') return styles.statusBadgeSuccess;
  if (state === 'invalid') return styles.statusBadgeWarning;
  return styles.statusBadgeNeutral;
}

export default function SetupStep3Page() {
  const [hydrated, setHydrated] = useState(false);
  const [token, setToken] = useState(DEFAULT_SETUP.notion.token);
  const [databaseId, setDatabaseId] = useState(DEFAULT_SETUP.notion.databaseId);
  const [parentPageId, setParentPageId] = useState(DEFAULT_SETUP.notion.parentPageId);
  const [connected, setConnected] = useState(DEFAULT_SETUP.notion.connected);
  const [columns, setColumns] = useState<string[]>(DEFAULT_SETUP.notion.templateColumns);
  const [status, setStatus] = useState('');
  const [tokenValidation, setTokenValidation] = useState<ValidationState>('unknown');
  const [databaseValidation, setDatabaseValidation] = useState<ValidationState>('unknown');

  useEffect(() => {
    const initial = loadSetup();
    setToken(initial.notion.token);
    setDatabaseId(initial.notion.databaseId);
    setParentPageId(initial.notion.parentPageId);
    setConnected(initial.notion.connected);
    setColumns(initial.notion.templateColumns);
    if (initial.notion.connected && initial.notion.token && initial.notion.databaseId) {
      setTokenValidation('valid');
      setDatabaseValidation('valid');
    } else {
      setTokenValidation(initial.notion.token ? 'unknown' : 'missing');
      setDatabaseValidation(initial.notion.databaseId ? 'unknown' : 'missing');
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const current = loadSetup();
    saveSetup({
      ...current,
      notion: {
        ...current.notion,
        token,
        databaseId,
        parentPageId,
        connected,
        templateColumns: columns,
      },
    });
  }, [hydrated, token, databaseId, parentPageId, connected, columns]);

  const persist = () => {
    const current = loadSetup();
    saveSetup({
      ...current,
      notion: {
        ...current.notion,
        token,
        databaseId,
        parentPageId,
        connected,
        templateColumns: columns,
      },
    });
  }

  const onConnect = async () => {
    if (!token.trim()) {
      setTokenValidation('missing');
      setDatabaseValidation(databaseId.trim() ? 'unknown' : 'missing');
      setConnected(false);
      setStatus('Enter your Notion token first.');
      return;
    }

    const result = await callApi<NotionConnectData>('/api/notion/connect', {
      method: 'POST',
      body: JSON.stringify({ token, databaseId }),
    });

    const errorCode = result.error?.code ?? '';
    const hasDatabaseId = databaseId.trim().length > 0;
    const tokenVerified = !!result.ok;
    const readyToRun = tokenVerified && hasDatabaseId;

    if (result.ok) {
      setTokenValidation('valid');
      setDatabaseValidation(hasDatabaseId ? 'valid' : 'missing');
    } else if (errorCode === 'notion_db_inaccessible') {
      setTokenValidation('valid');
      setDatabaseValidation('invalid');
    } else if (errorCode === 'missing_token') {
      setTokenValidation('missing');
      setDatabaseValidation(hasDatabaseId ? 'unknown' : 'missing');
    } else {
      setTokenValidation('invalid');
      setDatabaseValidation(hasDatabaseId ? 'unknown' : 'missing');
    }

    setConnected(readyToRun);
    if (readyToRun) {
      setStatus('✅ Notion connected successfully.');
      return;
    }
    if (tokenVerified) {
      setStatus('✅ Token verified. Add Database ID or click "Create Template Notion DB" to continue.');
      return;
    }
    setStatus(`⚠️ Notion connect failed (${result.error?.message ?? 'unknown'}).`);
  };

  const onCreateTemplate = async () => {
    if (!token.trim()) {
      setTokenValidation('missing');
      setDatabaseValidation(databaseId.trim() ? 'unknown' : 'missing');
      setConnected(false);
      setStatus('Enter your Notion token before creating template DB.');
      return;
    }
    const result = await callApi<CreateTemplateData>('/api/notion/createTemplate', {
      method: 'POST',
      body: JSON.stringify({ token, parentPageId }),
    });

    const dbId = result.data?.databaseId ?? result.data?.dbId;
    if (dbId) {
      setDatabaseId(dbId);
      setColumns(result.data?.columns ?? []);
      setConnected(true);
      setTokenValidation('valid');
      setDatabaseValidation('valid');
      setStatus(`✅ Template DB created: ${dbId}`);
      return;
    }

    setConnected(false);
    setTokenValidation(result.error?.code === 'missing_token' ? 'missing' : 'invalid');
    setDatabaseValidation('unknown');
    setStatus(`⚠️ Template creation failed (${result.error?.message ?? 'unknown'}).`);
  };

  if (!hydrated) {
    return (
      <main className={styles.pageWrap}>
        <section className={styles.stepShell}>
          <header className={styles.stepHeader}>
            <div>🦄 Job Unicorn</div>
            <div>Step 3/4</div>
          </header>
          <div className={styles.stepBodyWrap}>
            <h1 className={styles.stepPageTitle}>📋 Connect Your Notion</h1>
            <p className={styles.speechBubble}>Loading your setup...</p>
          </div>
        </section>
      </main>
    );
  };

  return (
    <StepLayout
      step={3}
      title="📋 Connect Your Notion"
      subtitle="I'll save all your perfect jobs to Notion!"
      backHref="/setup/step2"
      nextHref="/setup/step4"
      nextDisabled={!connected}
      onNextClick={persist}
    >
      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Notion Connection Status</h3>
        <div className={styles.statusBadgeRow}>
          <span className={`${styles.statusBadge} ${validationClassName(tokenValidation)}`}>
            {validationLabel('token', tokenValidation)}
          </span>
          <span className={`${styles.statusBadge} ${validationClassName(databaseValidation)}`}>
            {validationLabel('database', databaseValidation)}
          </span>
          <span className={`${styles.statusBadge} ${connected ? styles.statusBadgeSuccess : styles.statusBadgeWarning}`}>
            {connected ? 'Notion: connected ✓' : 'Notion: not ready'}
          </span>
        </div>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Option 1 - Create Template DB (Recommended)</h3>
        <p className={styles.reviewLine}>
          Use your Notion token and parent page ID.
          <br />
          Job Unicorn creates a clean tracker database for you automatically.
        </p>
        <button type="button" className={styles.secondaryButton} onClick={onCreateTemplate}>
          Create Template Notion DB
        </button>
      </section>

      <section className={styles.reviewBlock}>
        <h3 className={styles.reviewTitle}>Option 2 - Manual Setup</h3>
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Notion Integration Token (Required)</label>
          <input
            className={styles.input}
            value={token}
            onChange={(event) => setToken(event.target.value)}
            placeholder="secret_xxxxxxxxx"
          />
          <p className={styles.reviewLine}>
            Keep this private.
            <br />
            It is used only for your run.
          </p>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Database ID (Required if template is not created)</label>
          <input
            className={styles.input}
            value={databaseId}
            onChange={(event) => setDatabaseId(event.target.value)}
            placeholder="abc123def456..."
          />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.label}>Parent Page ID (Required for template creation)</label>
          <input
            className={styles.input}
            value={parentPageId}
            onChange={(event) => setParentPageId(event.target.value)}
            placeholder="optional parent page id"
          />
        </div>

        <button type="button" className={styles.primaryButton} onClick={onConnect}>
          Connect and Verify Notion
        </button>
      </section>

      <div className={styles.hintBox}>
        <strong>How to set this step correctly</strong>
        <br />1) Create a Notion integration.
        <br />2) Share your page or DB with that integration.
        <br />3) Paste token and ID here.
        <br />4) Click Connect Notion.
      </div>

      {status ? <p className={styles.reviewLine}>{status}</p> : null}
      {columns.length > 0 ? <p className={styles.reviewLine}>Template columns: {columns.join(', ')}</p> : null}
    </StepLayout>
  );
}
