import { PacketaWidgetLoader } from './packeta-widget-loader';
import { environment } from '../../../environments/environment';

interface FakeScript {
  src: string;
  async: boolean;
  onload: (() => void) | null;
  onerror: (() => void) | null;
  remove: ReturnType<typeof vi.fn>;
}

describe('PacketaWidgetLoader', () => {
  let loader: PacketaWidgetLoader;
  let scripts: FakeScript[];

  beforeEach(() => {
    environment.packetaWidgetApiKey = 'test-widget-key';
    scripts = [];

    // `loadScript()` only ever creates 'script' elements, so the mock doesn't
    // need to handle other tag names.
    vi.spyOn(document, 'createElement').mockImplementation(() => {
      const script: FakeScript = {
        src: '',
        async: false,
        onload: null,
        onerror: null,
        remove: vi.fn(),
      };
      scripts.push(script);
      return script as unknown as HTMLElement;
    });
    vi.spyOn(document.head, 'appendChild').mockImplementation((node) => node as Node);

    delete window.Packeta;
    loader = new PacketaWidgetLoader();
  });

  afterEach(() => {
    environment.packetaWidgetApiKey = '';
    vi.restoreAllMocks();
    delete window.Packeta;
  });

  it('reports configured=true once an API key is set', () => {
    expect(loader.configured).toBe(true);
  });

  it('loads the widget script and opens the picker with the chosen point', async () => {
    const pickSpy = vi.fn((_apiKey: string, callback: (point: unknown) => void) =>
      callback({ id: 'z1', name: 'Point One' }),
    );
    const callback = vi.fn();

    loader.open(callback);
    expect(scripts).toHaveLength(1);

    window.Packeta = { Widget: { pick: pickSpy } };
    scripts[0].onload?.();

    await vi.waitFor(() => expect(callback).toHaveBeenCalledWith({ id: 'z1', name: 'Point One' }));
    expect(pickSpy).toHaveBeenCalledTimes(1);
  });

  it('resets the cached load promise and removes the failed script on error, so the next open() retries', async () => {
    const firstCallback = vi.fn();
    loader.open(firstCallback);
    expect(scripts).toHaveLength(1);

    scripts[0].onerror?.();

    await vi.waitFor(() => expect(firstCallback).toHaveBeenCalledWith(null));
    expect(scripts[0].remove).toHaveBeenCalledTimes(1);

    // A second attempt must load a fresh script rather than reusing the
    // rejected (and now stale) promise from the first failed attempt.
    const secondCallback = vi.fn();
    loader.open(secondCallback);
    expect(scripts).toHaveLength(2);

    const pickSpy = vi.fn((_apiKey: string, callback: (point: unknown) => void) =>
      callback({ id: 'z2', name: 'Point Two' }),
    );
    window.Packeta = { Widget: { pick: pickSpy } };
    scripts[1].onload?.();

    await vi.waitFor(() =>
      expect(secondCallback).toHaveBeenCalledWith({ id: 'z2', name: 'Point Two' }),
    );
  });

  it('calls back with null and does not load the script when no API key is configured', () => {
    environment.packetaWidgetApiKey = '';
    loader = new PacketaWidgetLoader();
    const callback = vi.fn();

    loader.open(callback);

    expect(callback).toHaveBeenCalledWith(null);
    expect(scripts).toHaveLength(0);
  });
});
