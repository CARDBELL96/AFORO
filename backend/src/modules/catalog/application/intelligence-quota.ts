import { BusinessError } from '../../../shared';

export class IntelligenceQuota {
  private readonly windows = new Map<string, { count: number; until: number; active: number }>();
  private active = 0;

  constructor(private readonly clock = Date.now) {}

  async run<T>(organization: string, generate: () => Promise<T>): Promise<T> {
    const now = this.clock();
    for (const [id, window] of this.windows) {
      if (window.until <= now && window.active === 0) this.windows.delete(id);
    }
    const window = this.windows.get(organization) ?? { count: 0, until: now + 60_000, active: 0 };
    if (window.until <= now) {
      window.until = now + 60_000;
      window.count = 0;
    }
    if (this.active >= 8 || window.active >= 2 || window.count >= 12)
      throw new BusinessError(429, 'local_limit', 'Límite temporal de AFORO Intelligence.');
    this.windows.set(organization, window);
    this.active++;
    window.active++;
    window.count++;
    try {
      return await generate();
    } finally {
      window.active--;
      this.active--;
    }
  }
}
