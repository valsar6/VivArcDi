const LEADING_COUNT = /^\((\d+)\D*?\)\s+/;

export class UnreadRule {
  /**
   * Vivaldi's rule for a count in the page title: a title that starts with a number in parentheses,
   * such as "(3) Home / X". A count of zero is not unread.
   *
   * @param title The title of a tab.
   * @returns Whether the title says there is something unread.
   */
  public static matches(title: string | undefined): boolean {
    const count = LEADING_COUNT.exec(title ?? '')?.[1];
    return count !== undefined && Number(count) > 0;
  }
}
