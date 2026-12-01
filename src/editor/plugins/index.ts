/**
 * Plugin registration system.
 *
 * Plugins are plain objects with a unique name and lifecycle hooks.
 * The editor calls init() on registration and destroy() on teardown.
 */
import type { Editor } from '../editor';

export interface Plugin {
  /** Unique plugin name. */
  name: string;
  /** Called when the plugin is registered with the editor. */
  init?(editor: Editor): void;
  /** Called when the plugin is destroyed. */
  destroy?(editor: Editor): void;
  /** Whether the plugin is enabled by default. */
  defaultEnabled?: boolean;
}

export class PluginManager {
  private plugins = new Map<string, Plugin>();
  private enabled = new Map<string, boolean>();

  /** Register a plugin. Returns the plugin name. */
  register(plugin: Plugin): string {
    this.plugins.set(plugin.name, plugin);
    this.enabled.set(plugin.name, plugin.defaultEnabled !== false);
    return plugin.name;
  }

  /** Unregister a plugin. */
  unregister(name: string): boolean {
    return this.plugins.delete(name);
  }

  /** Enable a plugin. */
  enable(name: string): void {
    this.enabled.set(name, true);
  }

  /** Disable a plugin. */
  disable(name: string): void {
    this.enabled.set(name, false);
  }

  /** Check if a plugin is enabled. */
  isEnabled(name: string): boolean {
    return this.enabled.get(name) ?? false;
  }

  /** Get all registered plugin names. */
  names(): string[] {
    return [...this.plugins.keys()];
  }

  /** Get all enabled plugins. */
  enabledPlugins(): Plugin[] {
    const result: Plugin[] = [];
    for (const [name, plugin] of this.plugins) {
      if (this.enabled.get(name)) result.push(plugin);
    }
    return result;
  }

  /** Get a plugin by name. */
  get(name: string): Plugin | undefined {
    return this.plugins.get(name);
  }

  /** Initialize all enabled plugins. */
  initAll(editor: Editor): void {
    for (const plugin of this.enabledPlugins()) {
      try {
        plugin.init?.(editor);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[plugins] error initializing "${plugin.name}":`, err);
      }
    }
  }

  /** Destroy all plugins. */
  destroyAll(editor: Editor): void {
    for (const plugin of this.enabledPlugins()) {
      try {
        plugin.destroy?.(editor);
      } catch (err) {
        // eslint-disable-next-line no-console
        console.error(`[plugins] error destroying "${plugin.name}":`, err);
      }
    }
  }
}

/** Helper to create a plugin with the given name and hooks. */
export function definePlugin(name: string, options: Partial<Plugin> = {}): Plugin {
  return { name, ...options };
}
