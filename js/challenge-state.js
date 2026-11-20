/** One active question owns its events. Finished questions cannot be changed again. */
export function createProgress() {
  return { status: 'active', outcome: null, handledWaves: new Set(), exitedWaves: new Set(), collectedTargets: new Set() };
}

export function hitGate(challenge, progress, waveIndex, lane) {
  const wave = challenge.waves[waveIndex];
  if (progress.status !== 'active' || progress.handledWaves.has(waveIndex)
    || !wave || !Number.isInteger(lane) || lane < 0 || lane >= wave.options.length) return false;
  progress.handledWaves.add(waveIndex);
  if (!wave.correctLanes.includes(lane)) {
    progress.status = 'completed';
    progress.outcome = 'wrong';
    return true;
  }
  // A spelling wave names the blank it fills; otherwise the answer text says which target was collected.
  const answer = wave.options[lane];
  const target = wave.target ?? challenge.entries.findIndex((entry) =>
    (challenge.direction === 'meaning' ? entry.meaning : entry.word) === answer);
  progress.collectedTargets.add(target);
  if (progress.collectedTargets.size === challenge.requiredCount) {
    progress.status = 'completed';
    progress.outcome = 'correct';
  }
  return true;
}

/** The caller supplies stage geometry; the runner position never determines expiry. */
export function expireWave(challenge, progress, waveIndex, gateRects, stageBottom) {
  if (progress.status !== 'active' || progress.exitedWaves.has(waveIndex)
    || !challenge.waves[waveIndex] || !gateRects.length
    || !gateRects.every((rect) => rect.top >= stageBottom)) return false;
  progress.handledWaves.add(waveIndex);
  progress.exitedWaves.add(waveIndex);
  if (progress.exitedWaves.size === challenge.waves.length) {
    progress.status = 'completed';
    progress.outcome = 'skip';
  }
  return true;
}
