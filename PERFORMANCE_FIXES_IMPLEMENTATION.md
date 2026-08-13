# Performance Fixes Implementation Checklist

## Quick Reference

### Files to Modify

1. **src/store/ModelStore.ts** (8 changes)
   - [ ] Add context release timeout (line ~1472)
   - [ ] Add metadata fetch timeout (line ~1201)
   - [ ] Add background GGUF loading (line ~1316)
   - [ ] Move to background thread (line ~1571)
   - [ ] Fix image completion (line ~2913)
   - [ ] Add useCallback wrappers (multiple)

2. **src/components/SidebarContent/SidebarContent.tsx** (1 change)
   - [ ] Add virtualization props to SectionList (line ~641)

3. **src/components/ChatView/ChatView.tsx** (8 changes)
   - [ ] Add useCallback to all handlers (lines ~414-600)
   - [ ] Add FlatList optimization (line ~933)

4. **src/screens/ModelsScreen/ModelsScreen.tsx** (1 change)
   - [ ] Replace nested FlatLists (line ~362)

5. **src/store/HFStore.ts** (1 change)
   - [ ] Improve debounce logic (line ~200)

6. **src/kusmus/store/BrainHubStore.ts** (3 changes)
   - [ ] Break circular dependency (line ~98)
   - [ ] Fix Storage Sniper (line ~209)
   - [ ] Add safety checks (line ~214)

7. **src/kusmus/store/PersonaStore.ts** (2 changes)
   - [ ] Replace loadModel with selectModel (line ~525)
   - [ ] Add fallback logic (line ~520)

8. **src/kusmus/services/DispatcherService.ts** (2 changes)
   - [ ] Add release method (line ~70)
   - [ ] Add auto-release timeout (line ~50)

### New Files to Create

1. **src/utils/imageCompressionUtils.ts**
2. **src/kusmus/services/KusmusEventBus.ts**

---

## Testing Checklist

### Mobile Performance

- [ ] SidebarContent renders 200+ sessions in < 500ms
- [ ] ModelsScreen accordion expand takes < 300ms
- [ ] Switching models doesn't freeze UI
- [ ] Images compress to < 100KB
- [ ] GGUF metadata loads in background
- [ ] Handler memoization prevents re-renders

### Kusmus Integration

- [ ] BrainHubStore loads without circular dependency errors
- [ ] PersonaStore switches models gracefully
- [ ] Dispatcher initializes and releases cleanly
- [ ] Storage Sniper doesn't delete active models
- [ ] Elite model unavailable → fallback to Dispatcher

### Memory Profiling

Use React Native Debugger:

```bash
# Baseline
npm run dev
# Open Debugger → Profiler → Record → Switch models → Stop

# Check metrics:
# - Heap size after model switch
# - GC frequency
# - Memory leaks (retained objects)
```

---

## Deployment

1. **Local Testing**
   ```bash
   git checkout performance-optimization
   npm install
   npm run dev  # Test on emulator
   ```

2. **Code Review**
   - 2 approvals required
   - Performance metrics in PR description

3. **Merge to Main**
   ```bash
   git pull origin main
   git merge performance-optimization
   git push origin main
   ```

4. **Tag Release**
   ```bash
   git tag -a v1.1.0-performance -m "Performance optimization release"
   git push origin v1.1.0-performance
   ```
