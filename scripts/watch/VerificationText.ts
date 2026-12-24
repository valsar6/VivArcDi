import type { CheckProblem, Verdict } from './Verification.js';
import { VerificationMarker } from './VerificationMarker.js';
import type { LabRequest } from './VerificationTypes.js';
import type { WatchReport } from './TriageTypes.js';
import { Verification } from './Verification.js';

const SHORT_SHA = 7;

export interface VerificationContent {
  request: LabRequest;
  runUrl: string;
  fingerprint: string;
  verdict: Exclude<Verdict, { state: 'unfinished' }>;
}

const code = (name: string): string => `\`${name.replaceAll('`', "'")}\``;

function problemLine({ name, runs }: CheckProblem): string {
  const where = runs.map(({ run, result, catalog }) => `${result} in ${catalog ? 'the full catalog run' : `run ${run}`}`);
  return `- ${code(name)}: ${where.join(', ')}`;
}

function passLine({ repeat, only, full }: LabRequest): string {
  const catalog = only.length > 0 && full ? ' and in the full catalog run' : '';
  return `Every failing check passed in ${repeat} of ${repeat} runs${catalog}. Closing the issue.`;
}

export class VerificationText {
  /**
   * @param content The lab run, its page, the fingerprint and the verdict.
   * @returns The body of the verification comment, marker last.
   */
  public static comment({ request, runUrl, fingerprint, verdict }: VerificationContent): string {
    const { ref, channel, version, checks } = request;
    return [
      '### Verification',
      '',
      verdict.state === 'pass' ? passLine(request) : 'The failure reproduces on the same build. The issue stays open.',
      '',
      `Run: ${runUrl}`,
      `Commit: ${ref.slice(0, SHORT_SHA)} (${ref})`,
      `Vivaldi: ${channel} ${version}`,
      '',
      ...(verdict.state === 'pass' ? checks.map((name) => `- ${code(name)}`) : verdict.problems.map(problemLine)),
      '',
      VerificationMarker.marker(fingerprint, ref, verdict.state),
    ].join('\n');
  }

  /**
   * @param report The failing report whose Vivaldi version the apt repository no longer offers.
   * @returns The body of the comment that says so, marker last.
   */
  public static unavailable(report: WatchReport): string {
    return [
      '### Verification',
      '',
      `Vivaldi ${report.channel} ${report.version} is no longer available in the apt repository, so the failing`
        + ' checks cannot be run again on the same build. The issue stays open.',
      '',
      ...report.failing.map((name) => `- ${code(name)}`),
      '',
      VerificationMarker.unavailable(Verification.build(report)),
    ].join('\n');
  }

  /**
   * @param request The lab run a dry run would dispatch.
   * @returns The lines that describe it.
   */
  public static plan(request: LabRequest): string[] {
    const { ref, channel, version, repeat, full, compare, only } = request;
    return [
      `  ref ${ref}`,
      `  Vivaldi ${channel} ${version}, repeat ${repeat}, full ${full}, compare ${compare}`,
      `  only ${only.length === 0 ? 'none' : only.map(code).join(', ')}`,
    ];
  }
}
