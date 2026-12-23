const LEADING_COUNT = /^\((\d+)\D*?\)\s+/;
class UnreadRule {
  /**
   * Vivaldi's rule for a count in the page title: a title that starts with a number in parentheses,
   * such as "(3) Home / X". A count of zero is not unread.
   *
   * @param title The title of a tab.
   * @returns Whether the title says there is something unread.
   */
  static matches(title) {
    const count = LEADING_COUNT.exec(title ?? "")?.[1];
    return count !== void 0 && Number(count) > 0;
  }
}
export {
  UnreadRule
};
