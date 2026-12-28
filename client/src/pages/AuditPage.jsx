import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { AlertBanner, Badge, Button, Card, PageHeader, PageSubtitle, PageTitle, Table } from '../components/ui';

export function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [dbName, setDbName] = useState('');
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');

  const load = async (outcome = '') => {
    try {
      const qs = outcome ? `?outcome=${encodeURIComponent(outcome)}` : '';
      const data = await apiRequest(`/api/audit${qs}`);
      setLogs(data.logs || []);
      setDbName(data.database);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load(filter);
  }, [filter]);

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Security & RBAC Audit Log</PageTitle>
          <PageSubtitle>
            Isolated log stream from <code>{dbName || '…'}</code> including denied RBAC and cross-tenant JWT attempts.
          </PageSubtitle>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['', 'allowed', 'denied', 'system'].map((f) => (
            <Button
              key={f || 'all'}
              $sm
              $variant={filter === f ? 'primary' : 'outline'}
              onClick={() => setFilter(f)}
            >
              {f || 'All'}
            </Button>
          ))}
        </div>
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}

      <Card $pad="0">
        <Table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Outcome</th>
              <th>Actor</th>
              <th>Action</th>
              <th>Summary</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                  No audit events match this filter.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id}>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-muted)' }}>
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td>
                    <Badge
                      $tone={
                        l.outcome === 'denied'
                          ? 'danger'
                          : l.outcome === 'allowed'
                          ? 'success'
                          : 'brand'
                      }
                    >
                      {l.outcome}
                    </Badge>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{l.actorEmail}</div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{l.actorRole}</div>
                  </td>
                  <td><code>{l.resource}:{l.action}</code></td>
                  <td style={{ fontSize: 13 }}>{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
