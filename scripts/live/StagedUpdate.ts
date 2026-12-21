const VERSION_FOLDER = /^\d+\.\d+\.\d+\.\d+$/;
const STAGED_FILES = ['new_vivaldi.exe', 'new_vivaldi_proxy.exe'];

/**
 * Lists what an update stages in the Application folder of a lab copy.
 *
 * @param applicationDir The `Application` folder holding the executable.
 * @param version The version the lab copy runs.
 * @param readDir Lists a folder; `fs.promises.readdir` in the lab, a fake in tests.
 * @returns The version folders other than `version` and the staged executables found.
 */
export async function stagedUpdate(applicationDir: string, version: string, readDir: (path: string) => Promise<string[]>): Promise<string[]> {
  const names = await readDir(applicationDir);
  return names.filter((name) => (VERSION_FOLDER.test(name) && name !== version) || STAGED_FILES.includes(name));
}
