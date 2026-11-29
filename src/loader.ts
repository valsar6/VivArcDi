import { VivArcDi } from './core/boot/VivArcDi.js';
import { createDefaultRegistry } from './modules/index.js';
import { SettingsOverrides } from './settings/SettingsOverrides.js';

void VivArcDi.boot(new URL('./', import.meta.url), createDefaultRegistry(), globalThis.document, new SettingsOverrides());
