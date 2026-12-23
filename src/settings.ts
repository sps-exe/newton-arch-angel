import Conf from 'conf';
import type { Assignment } from './core/ranking.js';

export type Details = Pick<Assignment, 'weight' | 'difficulty' | 'done'>;

type Settings = { anthropicApiKey?: string; details: Record<string, Details> };

const settings = new Conf<Settings>({
  projectName: 'newton-autopilot',
  defaults: { details: {} },
  // This value is public, so it only stops the file being read at a glance.
  // The file permission is what keeps other users of the computer out.
  encryptionKey: 'newton-auto-pilot-fallback-encryption-key-rotate-in-prod',
  configFileMode: 0o600,
  clearInvalidConfig: true,
});

export const getApiKey = () =>
  process.env.ANTHROPIC_API_KEY?.trim() || settings.get('anthropicApiKey');
export const saveApiKey = (key: string) => settings.set('anthropicApiKey', key);
export const forgetApiKey = () => settings.delete('anthropicApiKey');

export const getDetails = () => settings.get('details');
export const saveDetails = (id: string, details: Details) =>
  settings.set('details', { ...getDetails(), [id]: { ...getDetails()[id], ...details } });
