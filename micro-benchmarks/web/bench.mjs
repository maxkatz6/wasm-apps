// Shared page driver. Each build's main.mjs starts its runtime and passes the exported scenario API.
// Console usage: avaloniaBench.list(), await avaloniaBench.run('hit-test', { samples: 5 })

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function installBench(api) {
  while (!api.IsReady()) await sleep(20);

  const list = () => api.ListScenarios().split(';').map(entry => {
    const [name, kind] = entry.split(':');
    return { name, kind };
  });

  async function completion() {
    while (!api.GetState()) await sleep(10);
    if (api.GetState() === 2) throw new Error(api.GetError());
    return api.GetResult();
  }

  function managedSample(durationMs) {
    const start = performance.now();
    let ops = 0;
    while (performance.now() - start < durationMs) ops += api.RunManagedIteration();
    return ops / ((performance.now() - start) / 1000);
  }

  function sample(kind, durationMs) {
    if (kind === 'managed') return managedSample(durationMs);
    if (kind === 'frames') api.StartFrameSample(durationMs);
    else api.StartAsyncSample(durationMs);
    return completion();
  }

  // Returns every sample, warm-up first. Units are operations per second, or frames per second.
  async function run(name, { warmup = 1, samples = 5, sampleMs = 1000 } = {}) {
    const scenario = list().find(s => s.name === name);
    if (!scenario) throw new Error(`Unknown scenario '${name}'`);
    api.PrepareScenario(name);
    await completion();
    try {
      const values = [];
      for (let i = 0; i < warmup + samples; i++) {
        values.push(await sample(scenario.kind, sampleMs));
        await sleep(0);
      }
      return values;
    } finally {
      api.ClearScenario();
    }
  }

  globalThis.avaloniaBench = { list, run };
}
