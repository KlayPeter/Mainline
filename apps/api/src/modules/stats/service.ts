import type { StatsSnapshot } from "@mainline/contracts";

import { StatsRepository } from "./repository.js";

export class StatsService {
  constructor(private readonly repository: StatsRepository) {}

  getStats(): StatsSnapshot {
    return this.repository.getStats();
  }
}
