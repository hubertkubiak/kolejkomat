import { DeviceSupportService } from './device-support';

class FakeRecognition {
  static said: string | null = 'lekarz od oczu';
  lang = '';
  interimResults = true;
  maxAlternatives = 5;
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  onend: (() => void) | null = null;
  start(): void {
    expect(this.lang).toBe('pl-PL');
    setTimeout(() => {
      if (FakeRecognition.said) this.onresult?.({ results: [[{ transcript: ` ${FakeRecognition.said} ` }]] });
      else this.onerror?.('no-speech');
      this.onend?.();
    });
  }
}

describe('voice search on the web', () => {
  const g = globalThis as unknown as { webkitSpeechRecognition?: unknown };

  afterEach(() => delete g.webkitSpeechRecognition);

  it('is offered only with the Web Speech API', async () => {
    const s = new DeviceSupportService();
    expect(await s.speechAvailable()).toBe(false);
    g.webkitSpeechRecognition = FakeRecognition;
    expect(await s.speechAvailable()).toBe(true);
  });

  it('listens once in Polish and returns the trimmed text, or null', async () => {
    g.webkitSpeechRecognition = FakeRecognition;
    const s = new DeviceSupportService();
    FakeRecognition.said = 'lekarz od oczu';
    expect(await s.recognizeSpeech()).toBe('lekarz od oczu');
    FakeRecognition.said = null;
    expect(await s.recognizeSpeech()).toBeNull();
  });
});
