// Not wired in: the app uses a built-in Z-BOX list (MOCK_ZBOXES) instead.
import { Service } from '@angular/core';
import { environment } from '../../../environments/environment';
import type { PacketaPickupPoint } from '../interfaces/packeta.interface';

// Packeta's Widget v6 script (docs.packeta.com/docs/pudo-delivery/widget).
const PACKETA_WIDGET_SCRIPT_URL = 'https://widget.packeta.com/v6/www/js/library.js';

interface PacketaWidgetPoint {
  id: string;
  name: string;
  [key: string]: unknown;
}

type PacketaWidgetOptions = Record<string, unknown>;

interface PacketaGlobal {
  Widget: {
    pick(
      apiKey: string,
      callback: (point: PacketaWidgetPoint | null) => void,
      options?: PacketaWidgetOptions,
    ): void;
  };
}

declare global {
  interface Window {
    Packeta?: PacketaGlobal;
  }
}

// Wraps Packeta's widget script, so tests can swap it for a mock.
@Service()
export class PacketaWidgetLoader {
  private scriptLoadPromise: Promise<void> | null = null;

  // False until packetaWidgetApiKey is configured.
  readonly configured = !!environment.packetaWidgetApiKey;

  // Loads the script once and opens the picker; `callback` gets { id, name } or null on cancel.
  open(
    callback: (point: PacketaPickupPoint | null) => void,
    options: PacketaWidgetOptions = {},
  ): void {
    if (!this.configured) {
      console.error(
        '[packeta] packetaWidgetApiKey is not configured in the environment — cannot open the pickup point widget.',
      );
      callback(null);
      return;
    }

    this.loadScript()
      .then(() => {
        if (!window.Packeta) {
          throw new Error(
            'Packeta widget script loaded but did not expose the expected window.Packeta global',
          );
        }
        window.Packeta.Widget.pick(
          environment.packetaWidgetApiKey,
          (point) => callback(point ? { id: point.id, name: point.name } : null),
          options,
        );
      })
      .catch((err) => {
        console.error('[packeta] Failed to load or open the pickup point widget', err);
        callback(null);
      });
  }

  private loadScript(): Promise<void> {
    if (window.Packeta) {
      return Promise.resolve();
    }
    if (this.scriptLoadPromise) {
      return this.scriptLoadPromise;
    }

    this.scriptLoadPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = PACKETA_WIDGET_SCRIPT_URL;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        // Don't cache the rejected promise, so the next open() retries the load.
        this.scriptLoadPromise = null;
        script.remove();
        reject(new Error('Failed to load the Packeta widget script'));
      };
      document.head.appendChild(script);
    });

    return this.scriptLoadPromise;
  }
}
