import {brainHubStore} from '../BrainHubStore';
import {STORAGE_BUDGET} from '../../models/dispatcherModel';
import {ELITE_7_MODELS} from '../../models/elite7Models';

describe('BrainHubStore', () => {
  beforeEach(() => {
    brainHubStore.downloadedModelIds = [];
    brainHubStore.activeEliteRole = null;
    brainHubStore.activeEliteStatus = 'idle';
    brainHubStore.dispatcherStatus = 'idle';
    brainHubStore.hiveOptIn = false;
    brainHubStore.storageCeilingGB = 5;
  });

  it('should initialize with default values', () => {
    expect(brainHubStore.downloadedModelIds).toEqual([]);
    expect(brainHubStore.activeEliteRole).toBeNull();
    expect(brainHubStore.activeEliteModel).toBeNull();
    expect(brainHubStore.dispatcherStatus).toBe('idle');
  });

  it('should mark a model as downloaded', () => {
    const mockId = ELITE_7_MODELS[0].id;
    brainHubStore.markModelDownloaded(mockId);
    expect(brainHubStore.downloadedModelIds).toContain(mockId);
  });

  it('should not duplicate model ids in downloaded list', () => {
    const mockId = ELITE_7_MODELS[0].id;
    brainHubStore.markModelDownloaded(mockId);
    brainHubStore.markModelDownloaded(mockId);
    expect(brainHubStore.downloadedModelIds.length).toBe(1);
  });

  it('should mark a model as deleted', () => {
    const mockId = ELITE_7_MODELS[0].id;
    brainHubStore.markModelDownloaded(mockId);
    brainHubStore.markModelDeleted(mockId);
    expect(brainHubStore.downloadedModelIds).not.toContain(mockId);
  });

  it('should clear active status if active model is deleted', () => {
    const mockModel = ELITE_7_MODELS[0];
    brainHubStore.markModelDownloaded(mockModel.id);
    brainHubStore.setActiveElite(mockModel.kusmusMeta.kusmusRole);
    brainHubStore.setEliteActive();

    expect(brainHubStore.activeEliteRole).toBe(mockModel.kusmusMeta.kusmusRole);
    expect(brainHubStore.activeEliteStatus).toBe('active');

    brainHubStore.markModelDeleted(mockModel.id);
    expect(brainHubStore.activeEliteRole).toBeNull();
    expect(brainHubStore.activeEliteStatus).toBe('idle');
  });

  it('should not activate a model if not downloaded', () => {
    const mockRole = ELITE_7_MODELS[0].kusmusMeta.kusmusRole;
    brainHubStore.setActiveElite(mockRole);
    expect(brainHubStore.activeEliteRole).toBeNull();
  });

  it('should set active elite when downloaded', () => {
    const mockModel = ELITE_7_MODELS[0];
    brainHubStore.markModelDownloaded(mockModel.id);
    brainHubStore.setActiveElite(mockModel.kusmusMeta.kusmusRole);
    expect(brainHubStore.activeEliteRole).toBe(mockModel.kusmusMeta.kusmusRole);
    expect(brainHubStore.activeEliteStatus).toBe('loading');
  });

  it('should calculate storage budget correctly', () => {
    const mockModel = ELITE_7_MODELS[0];
    brainHubStore.markModelDownloaded(mockModel.id);
    const budget = brainHubStore.storageBudget;

    expect(budget.totalCeiling).toBe(STORAGE_BUDGET.TOTAL_CEILING_BYTES);
    expect(budget.eliteModelsSize).toBe(mockModel.size);
    expect(budget.used).toBe(
      mockModel.size + budget.dispatcherSize,
    );
    const expectedAvailable =
      STORAGE_BUDGET.TOTAL_CEILING_BYTES -
      budget.used -
      STORAGE_BUDGET.APP_RESERVED_BYTES;
    expect(budget.available).toBe(expectedAvailable);
  });

  it('should respect canDownloadModel constraints', async () => {
    // Assuming the first model is small enough to fit initially
    expect(await brainHubStore.canDownloadModel(ELITE_7_MODELS[0])).toBe(true);

    // Mock an artificially huge model
    const hugeModel = {
      ...ELITE_7_MODELS[0],
      size: STORAGE_BUDGET.TOTAL_CEILING_BYTES * 2,
    };
    expect(await brainHubStore.canDownloadModel(hugeModel)).toBe(false);
  });
});
