const FIELD = /^ {2}- type: /m;
const ADVISORY = 'security/advisories/new';
const COVENANT = 'Contributor Covenant';

export class Repository {
  /**
   * Reports what the bug report form, SECURITY.md and CODE_OF_CONDUCT.md lack.
   *
   * @param bugReport The text of .github/ISSUE_TEMPLATE/bug-report.yml.
   * @param security The text of SECURITY.md, or undefined when the file does not exist.
   * @param conduct The text of CODE_OF_CONDUCT.md, or undefined when the file does not exist.
   */
  public problems(bugReport: string, security: string | undefined, conduct: string | undefined): string[] {
    return [...bugReportProblems(bugReport), ...securityProblems(security), ...conductProblems(conduct)];
  }
}

function bugReportProblems(text: string): string[] {
  const fields = text.split(FIELD).slice(1);
  return [
    ...(fields.some(hasRequiredLabel('Vivaldi version')) ? [] : ['the bug report has no Vivaldi version field']),
    ...(fields.some(diagnosisField)
      ? []
      : ['the bug report has no diagnosis field that names VivArcDi Settings and installer status']),
  ];
}

function hasRequiredLabel(label: string): (field: string) => boolean {
  const pattern = new RegExp(`^\\s+label: ${label}\\s*$`, 'm');
  return (field) => pattern.test(field) && /^\s+required: true\s*$/m.test(field);
}

function diagnosisField(field: string): boolean {
  return (
    /^\s+label: Diagnosis\s*$/m.test(field) &&
    field.includes('VivArcDi Settings') &&
    field.includes('installer status')
  );
}

function securityProblems(security: string | undefined): string[] {
  if (security === undefined) {
    return ['SECURITY.md is missing'];
  }
  return security.includes(ADVISORY) ? [] : ['SECURITY.md names no private reporting channel'];
}

function conductProblems(conduct: string | undefined): string[] {
  if (conduct === undefined) {
    return ['CODE_OF_CONDUCT.md is missing'];
  }
  return conduct.includes(COVENANT) ? [] : ['CODE_OF_CONDUCT.md is not the Contributor Covenant'];
}
