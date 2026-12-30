'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const providers = require('../lib/providers');

function withEnv(map, fn){
  const keys = Object.keys(map);
  const prev = {};
  for(const k of keys){ prev[k] = process.env[k]; if(map[k]==null) delete process.env[k]; else process.env[k] = map[k]; }
  const restore = () => {
    for(const k of keys){ if(prev[k]==null) delete process.env[k]; else process.env[k] = prev[k]; }
  };
  return Promise.resolve().then(fn).finally(restore);
}

test('NV-01：文字請求使用 glm-5.3 優先、接著 gemma-4-31b 與既有免費鏈', () => {
  assert.equal(providers.isVisionRequest('trend', null), false);
  assert.equal(providers.isVisionRequest('plan', null), false);
  assert.equal(providers.isVisionRequest('vetbrief', null), false);
  const list = providers.selectOpenRouterModels('trend', null);
  assert.deepEqual(list, [
    'z-ai/glm-5.3:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
    'openrouter/free',
  ]);
  for(const m of list) assert.ok(m.endsWith(':free') || m === 'openrouter/free', 'must be free: ' + m);
});

test('NV-01：影像請求絕不送給 glm-5.3 或 openrouter/free', () => {
  assert.equal(providers.isVisionRequest('vision_food', { mime: 'image/jpeg', data: 'abc' }), true);
  assert.equal(providers.isVisionRequest('vision_stool', null), true);
  assert.equal(providers.isVisionRequest('trend', { mime: 'image/jpeg', data: 'abc' }), true);
  const list = providers.selectOpenRouterModels('vision_food', { mime: 'image/jpeg', data: 'abc' });
  assert.deepEqual(list, [
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
    'nvidia/nemotron-3.5-super-vl:free',
  ]);
  assert.ok(!list.includes('z-ai/glm-5.3:free'));
  assert.ok(!list.includes('openrouter/free'));
});

test('NV-01：即使環境變數誤設純文字模型，影像分流仍會擋掉', async () => {
  await withEnv({ OPENROUTER_VISION_MODEL: 'z-ai/glm-5.3:free,google/gemma-4-31b-it:free,openrouter/free,openai/gpt-4o' }, () => {
    const list = providers.selectOpenRouterModels('vision_stool', { mime: 'image/jpeg', data: 'xx' });
    assert.deepEqual(list, ['google/gemma-4-31b-it:free']);
  });
});

test('NV-01：文字請求 glm-5.3 遇 429 會自動換 gemma-4-31b', async () => {
  const origFetch = global.fetch;
  const modelsCalled = [];
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    modelsCalled.push(body.model);
    if(body.model === 'z-ai/glm-5.3:free') return { status: 429, ok: false, json: async () => ({}) };
    return {
      status: 200, ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ level: 'green', headline: '近 30 天體重平穩', bullets: ['體重變化在 2% 內'], questions: [] }) } }] })
    };
  };
  try{
    await withEnv({ OPENROUTER_API_KEY: 'test-or-key', OPENROUTER_TEXT_MODEL: null, OPENROUTER_MODEL: null }, async () => {
      const out = await providers.callOpenRouter('trend', { window: 30 }, null, null);
      assert.equal(out.source, 'openrouter');
      assert.equal(out.model, 'google/gemma-4-31b-it:free');
      assert.deepEqual(modelsCalled, ['z-ai/glm-5.3:free', 'google/gemma-4-31b-it:free']);
    });
  } finally {
    global.fetch = origFetch;
  }
});

test('NV-01：影像請求先試 gemma-4-31b，不會呼叫 glm-5.3', async () => {
  const origFetch = global.fetch;
  const modelsCalled = [];
  global.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    modelsCalled.push(body.model);
    return {
      status: 200, ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ kind: 'food', summary: '乾糧標示', nutrients: {} }) } }] })
    };
  };
  try{
    await withEnv({ OPENROUTER_API_KEY: 'test-or-key', OPENROUTER_VISION_MODEL: null }, async () => {
      const out = await providers.callOpenRouter('vision_food', { pet: { species: 'dog' } }, { mime: 'image/jpeg', data: 'AAAA' }, null);
      assert.equal(out.source, 'openrouter');
      assert.equal(out.model, 'google/gemma-4-31b-it:free');
      assert.deepEqual(modelsCalled, ['google/gemma-4-31b-it:free']);
      assert.ok(!modelsCalled.includes('z-ai/glm-5.3:free'));
    });
  } finally {
    global.fetch = origFetch;
  }
});
