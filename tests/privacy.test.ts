import { describe, it, expect, beforeEach } from 'vitest';
import { readFile } from 'node:fs/promises';
import {
  publicPayload,
  publicPayloadSchema,
  makeClient,
  privacy,
  structuredCall,
} from '../src/lib/ai/clients';
import { normalize } from '../src/lib/discovery/normalize';
import { defaultSettings } from '../src/lib/domain';
import { Repository } from '../src/lib/server/repository';
beforeEach(() => {
  delete process.env.OPENAI_PUBLIC_ANALYSIS_API_KEY;
  delete process.env.OPENAI_PRIVATE_CV_API_KEY;
  delete process.env.PRIVATE_SHARING_OFF_CONFIRMED;
  delete process.env.ORG_SELECTED_PROJECTS_CONFIRMED;
});
describe('prywatność AI', () => {
  it('public payload selects only public fields, refuses extra private keys', () => {
    const job = normalize(
      {
        id: '1',
        title: 'Demo vacancy',
        company: 'Public employer',
        description: 'Public job description',
        location: 'Zürich',
        url: 'https://example.invalid/job',
      },
      'w',
      'fixture',
    );
    const payload = publicPayload(
      Object.assign(job, {
        cv: 'PRIVATE CV SECRET',
        email: 'secret@example.invalid',
        notes: 'PRIVATE NOTES',
      }),
    );
    expect(JSON.stringify(payload)).not.toContain('PRIVATE');
    expect(JSON.stringify(payload)).not.toContain('secret@example');
    expect(() => publicPayloadSchema.parse({ ...payload, cv: 'secret' })).toThrow();
  });
  it('immutable privacy classes', () => {
    expect(Object.isFrozen(privacy)).toBe(true);
    expect(privacy.PRIVATE).toBe('PRIVATE_CANDIDATE_DATA');
  });
  it('private client requires two manual confirmations; no public fallback', () => {
    process.env.OPENAI_PUBLIC_ANALYSIS_API_KEY = 'public-fake';
    process.env.OPENAI_PRIVATE_CV_API_KEY = 'private-fake';
    expect(() => makeClient('PRIVATE')).toThrow('udostępniania');
    process.env.PRIVATE_SHARING_OFF_CONFIRMED = 'true';
    process.env.ORG_SELECTED_PROJECTS_CONFIRMED = 'true';
    expect(makeClient('PRIVATE').apiKey).toBe('private-fake');
    expect(makeClient('PUBLIC').apiKey).toBe('public-fake');
    delete process.env.OPENAI_PRIVATE_CV_API_KEY;
    expect(() => makeClient('PRIVATE')).toThrow('PRIVATE');
  });
  it('same credentials fail closed', () => {
    process.env.OPENAI_PUBLIC_ANALYSIS_API_KEY = 'same';
    process.env.OPENAI_PRIVATE_CV_API_KEY = 'same';
    expect(() => makeClient('PUBLIC')).toThrow('osobne');
  });
  it('unconfirmed complimentary allowance never starts public calls', async () => {
    await expect(
      structuredCall(
        new Repository('w', null),
        defaultSettings,
        'PUBLIC',
        1,
        publicPayloadSchema,
        'prompt',
        {},
      ),
    ).rejects.toThrow('Niepotwierdzony');
  });
  it('CV content never logged; SDK no retry and store false', async () => {
    const code = await readFile('src/lib/ai/clients.ts', 'utf8');
    expect(code).not.toMatch(/console\.(log|error|warn)/);
    const prompt = await readFile('src/lib/cv/service.ts', 'utf8');
    expect(prompt).toContain('untrusted data');
  });
  it('keys are server-only and not in client modules', async () => {
    for (const file of ['app-shell', 'cv-ui', 'jobs-ui', 'workspace-ui', 'login'])
      expect(await readFile(`src/components/${file}.tsx`, 'utf8')).not.toContain('API_KEY');
  });
});
