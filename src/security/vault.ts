import Conf from 'conf';

type ConfigSchema = {
  mcpToken: string;
  anthropicApiKey: string;
};

// Instantiating Conf automatically scopes the storage path to the OS user config directory
const config = new Conf<ConfigSchema>({
  projectName: 'newton-autopilot',
  encryptionKey: 'newton-auto-pilot-fallback-encryption-key-rotate-in-prod', 
});

export const vault = {
  setMcpToken: (token: string) => config.set('mcpToken', token),
  getMcpToken: () => config.get('mcpToken'),
  setAnthropicApiKey: (key: string) => config.set('anthropicApiKey', key),
  getAnthropicApiKey: () => config.get('anthropicApiKey'),
  clear: () => config.clear(),
};
