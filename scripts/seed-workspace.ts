import { required, allowlist } from '../src/lib/server/config';
import { serviceClient } from '../src/lib/server/auth';
import { Repository, row } from '../src/lib/server/repository';
import { starterSources, saveSettings } from '../src/lib/server/seed';
import { defaultSettings } from '../src/lib/domain';
const db = serviceClient(),
  id = required('WORKSPACE_ID'),
  ids = allowlist();
const { error: w } = await db.from('workspaces').upsert({ id, name: 'JobPilot' });
if (w) throw w;
for (const [i, user_id] of ids.entries()) {
  const { error } = await db
    .from('workspace_members')
    .upsert({ workspace_id: id, user_id, approved: true, role: i === 0 ? 'admin' : 'member' });
  if (error) throw error;
}
const repo = new Repository(id, db);
if (!(await repo.list('workspace_settings')).length)
  await saveSettings(repo, { ...defaultSettings, dailyEnabled: false, paused: true });
if (!(await repo.list('job_sources')).length)
  for (const source of starterSources(id)) await repo.save('job_sources', source);
await repo.save('audit_events', {
  ...row(id),
  action: 'WORKSPACE_INITIALIZED',
  actor: 'bootstrap',
  entityId: id,
});
console.log(
  `Przestrzeń i ${ids.length} zatwierdzonych kont zainicjalizowano; monitoring wyłączony do konfiguracji.`,
);
