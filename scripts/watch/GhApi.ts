import type { CommandRunner } from './CommandRunner.js';

const REPOSITORY = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const DEFAULT_REPOSITORY = 'valsar6/VivArcDi';

export class GhApi {
  public readonly repository: string;
  #run: CommandRunner;

  /**
   * The REST API of one repository through `gh api`, with argument lists and JSON on standard input only.
   *
   * @param run Runs `gh`; a fake in tests.
   * @param repository `owner/name`.
   * @throws {Error} When the repository is not of that form.
   */
  constructor(run: CommandRunner, repository: string) {
    if (!REPOSITORY.test(repository)) {
      throw new Error(`"${repository}" is not a repository of the form owner/name`);
    }
    this.#run = run;
    this.repository = repository;
  }

  /**
   * @param env The environment, for `REPO`.
   * @returns The repository the watch issues belong to.
   */
  public static repositoryOf(env: NodeJS.ProcessEnv): string {
    return env['REPO'] || DEFAULT_REPOSITORY;
  }

  /**
   * @param path Path under the repository.
   * @returns The parsed reply.
   */
  public async get<Reply>(path: string): Promise<Reply> {
    return JSON.parse(await this.#run('gh', ['api', this.#path(path)])) as Reply;
  }

  /**
   * @param path Path of a list under the repository.
   * @returns The items of every page.
   */
  public async list<Item>(path: string): Promise<Item[]> {
    const reply = await this.#run('gh', ['api', '--paginate', this.#path(path), '--jq', '.[] | @json']);
    return reply.split('\n').filter((line) => line !== '').map((line) => JSON.parse(line) as Item);
  }

  /**
   * @param method HTTP method.
   * @param path Path under the repository.
   * @param body Sent as JSON.
   * @returns The reply as text, empty when GitHub answers with no content.
   */
  public send(method: 'POST' | 'PATCH', path: string, body: object): Promise<string> {
    const args = ['api', '--method', method, this.#path(path), '--input', '-'];
    return this.#run('gh', args, { input: JSON.stringify(body) });
  }

  #path(path: string): string {
    return `repos/${this.repository}/${path}`;
  }
}
