import {makeAutoObservable, runInAction} from 'mobx';
import {pythonBridgeService, PythonSkillResult} from '../kusmus/services/PythonBridgeService';

/**
 * SkillRunner – a lightweight MobX store that orchestrates the execution of
 * Python‑based "skills" via the native Chaquopy bridge.
 *
 * It provides a simple API used by services such as {@link LinguisticService}
 * to run a skill and obtain the result. The store tracks the execution state so
 * the UI can react (e.g., show a loading spinner) and captures any error that
 * occurs during the native call.
 */
class SkillRunner {
  /** Indicates whether a skill is currently being executed. */
  isRunning: boolean = false;

  /** Holds the most recent result from a successful execution. */
  lastResult: PythonSkillResult | null = null;

  /** Holds the error message if the most recent execution failed. */
  lastError: string | null = null;

  constructor() {
    makeAutoObservable(this);
  }

  /**
   * Execute a skill by delegating to the Python bridge.
   *
   * @param skillName The identifier of the skill to run (maps to a Python fn).
   * @param params    Parameters required by the skill.
   * @returns The {@link PythonSkillResult} returned from the native module.
   */
  async runSkill(
    skillName: string,
    params: Record<string, unknown>,
  ): Promise<PythonSkillResult> {
    // Reset previous state
    runInAction(() => {
      this.isRunning = true;
      this.lastResult = null;
      this.lastError = null;
    });

    try {
      const result = await pythonBridgeService.executeSkill(skillName, params);
      runInAction(() => {
        this.lastResult = result;
        this.isRunning = false;
      });
      return result;
    } catch (err: any) {
      const message = err?.message ?? String(err);
      runInAction(() => {
        this.lastError = message;
        this.isRunning = false;
      });
      // Re‑throw so callers can handle the failure if they wish.
      throw err;
    }
  }

  /** Clear the stored result and error – useful after handling them in UI. */
  clear() {
    runInAction(() => {
      this.lastResult = null;
      this.lastError = null;
      this.isRunning = false;
    });
  }
}

export const skillRunner = new SkillRunner();
