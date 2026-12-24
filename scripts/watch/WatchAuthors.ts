const BOT_LOGINS = ['app/github-actions', 'github-actions[bot]', 'github-actions'];
const MEMBERS = ['OWNER', 'MEMBER', 'COLLABORATOR'];

export class WatchAuthors {
  /**
   * @param login The login of an author, as `gh` or the REST API spells it.
   * @returns Whether it is the Actions bot that runs the watch.
   */
  public static isWatch(login: string): boolean {
    return BOT_LOGINS.includes(login);
  }

  /**
   * @param login The login of the author of a comment.
   * @param association The author association GitHub gives for it.
   * @returns Whether the comment counts: from the watch or from a member of the repository.
   */
  public static isTrusted(login: string, association: string): boolean {
    return WatchAuthors.isWatch(login) || MEMBERS.includes(association);
  }
}
