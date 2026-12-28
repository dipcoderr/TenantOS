import React, { useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import {
  AlertBanner,
  Badge,
  Button,
  Card,
  Field,
  Grid,
  Input,
  Label,
  PageHeader,
  PageSubtitle,
  PageTitle,
  Select,
  Table,
  Textarea,
} from '../components/ui';

export function ProjectsPage() {
  const { can } = useAuth();
  const [projects, setProjects] = useState([]);
  const [dbName, setDbName] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    name: '',
    key: '',
    description: '',
    status: 'active',
    classification: 'internal',
  });

  const load = async () => {
    try {
      const data = await apiRequest('/api/projects');
      setProjects(data.projects || []);
      setDbName(data.database);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/projects', { method: 'POST', body: form });
      setNotice(`Project "${form.name}" created inside ${dbName}.`);
      setForm({ name: '', key: '', description: '', status: 'active', classification: 'internal' });
      setShowNew(false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id, name) => {
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/projects/${id}`, { method: 'DELETE' });
      setNotice(`Deleted project "${name}".`);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <PageHeader>
        <div>
          <PageTitle>Projects</PageTitle>
          <PageSubtitle>
            Physically isolated in MongoDB database <code>{dbName || '…'}</code> — zero shared-collection filters needed.
          </PageSubtitle>
        </div>
        {can('projects', 'create') ? (
          <Button onClick={() => setShowNew((s) => !s)}>{showNew ? 'Cancel' : '+ New Project'}</Button>
        ) : (
          <Badge $tone="warning">Read-only (lacks projects:create)</Badge>
        )}
      </PageHeader>

      {error && <AlertBanner $tone="danger">{error}</AlertBanner>}
      {notice && <AlertBanner $tone="success">{notice}</AlertBanner>}

      {showNew && (
        <Card style={{ marginBottom: 20 }}>
          <form onSubmit={handleCreate}>
            <Grid $cols={2}>
              <Field>
                <Label>Project Name</Label>
                <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </Field>
              <Field>
                <Label>Project Key</Label>
                <Input
                  required
                  maxLength={10}
                  placeholder="PRJ"
                  value={form.key}
                  onChange={(e) => setForm({ ...form, key: e.target.value.toUpperCase() })}
                />
              </Field>
              <Field>
                <Label>Status</Label>
                <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="active">active</option>
                  <option value="planning">planning</option>
                  <option value="paused">paused</option>
                  <option value="completed">completed</option>
                </Select>
              </Field>
              <Field>
                <Label>Data Classification</Label>
                <Select
                  value={form.classification}
                  onChange={(e) => setForm({ ...form, classification: e.target.value })}
                >
                  <option value="internal">internal</option>
                  <option value="confidential">confidential</option>
                  <option value="soc2-restricted">soc2-restricted</option>
                </Select>
              </Field>
            </Grid>
            <Field>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <Button type="submit">Create Project</Button>
          </form>
        </Card>
      )}

      <Card $pad="0">
        <Table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Project</th>
              <th>Status</th>
              <th>Classification</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {projects.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                  No projects in this tenant database yet.
                </td>
              </tr>
            ) : (
              projects.map((p) => (
                <tr key={p.id}>
                  <td><code>{p.key}</code></td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{p.description}</div>
                  </td>
                  <td><Badge $tone={p.status === 'active' ? 'success' : 'default'}>{p.status}</Badge></td>
                  <td>
                    <Badge $tone={p.classification === 'soc2-restricted' ? 'danger' : 'brand'}>
                      {p.classification}
                    </Badge>
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    {can('projects', 'delete') ? (
                      <Button $sm $variant="outline" onClick={() => handleDelete(p.id, p.name)}>
                        Delete
                      </Button>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Protected</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}
