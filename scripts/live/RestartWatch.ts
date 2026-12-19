import type { CdpConnection } from './cdp/CdpConnection.js';
import type { TargetLister } from './cdp/WindowTarget.js';
import { RestartTimeline } from './RestartTimeline.js';
import { RestartTrace } from './RestartTrace.js';
import type { Connector } from './WindowProbe.js';

export interface WatchParts {
  payloadUrl: string;
  endpoint: string;
  list: TargetLister;
  connect: Connector;
  now: () => number;
}

export class RestartWatch {
  #cdp: CdpConnection;
  #trace: RestartTrace;
  #timeline: RestartTimeline;

  /**
   * Watches one restarted window while it boots: its navigation, its requests of the payload and a timeline of the targets.
   *
   * @param cdp The connection to the new window; create the watch before `Runtime.enable`.
   * @param parts The served payload, the endpoint and the readers it needs.
   */
  constructor(cdp: CdpConnection, parts: WatchParts) {
    this.#cdp = cdp;
    this.#trace = new RestartTrace(cdp, parts.payloadUrl, parts.now);
    this.#timeline = new RestartTimeline({ list: parts.list, endpoint: parts.endpoint, connect: parts.connect, now: parts.now });
  }

  /**
   * Enables the domains the trace reads and starts the timeline; call before the payload is injected.
   */
  public async begin(): Promise<void> {
    await Promise.all(['Network.enable', 'Page.enable', 'Page.setLifecycleEventsEnabled'].map((method) => this.#cdp.send(method, method === 'Page.setLifecycleEventsEnabled' ? { enabled: true } : {}).catch(() => undefined)));
    this.#timeline.begin(this.#trace.start);
  }

  /**
   * Stops the timeline and waits for its last sample.
   */
  public stop(): Promise<void> {
    return this.#timeline.stop();
  }

  /**
   * @returns Lines on the trace and the timeline.
   */
  public describe(): string[] {
    return [...this.#trace.describe(), ...this.#timeline.describe(), ...this.#timeline.describeMarkers()];
  }
}
