import test from 'node:test';
import assert from 'node:assert/strict';
import { rewriteSharedImports } from '../src/shared-imports.js';

const run = (code: string) => rewriteSharedImports(code);

test('named imports become a read from the host registry, keeping aliases', () => {
  const out = run('import { Button, Card as C } from "antd";\nconsole.log(Button, C);');
  assert.match(out, /const __shared_antd_0 = globalThis\.__AGENT_CREW__\.shared\["antd"\];/);
  assert.match(out, /const { Button, Card: C } = __shared_antd_0;/);
  assert.ok(!out.includes('import '));
});

test('default, default + named and namespace imports', () => {
  assert.match(run('import React from "react";'), /const React = __shared_react_0\.default \?\? __shared_react_0;/);
  const both = run('import React, { useState } from "react";');
  assert.match(both, /const React = /);
  assert.match(both, /const { useState } = __shared_react_0;/);
  assert.match(run('import * as R from "react";'), /const R = __shared_react_0;/);
});

test('multi-line imports and the jsx runtime', () => {
  const out = run('import {\n  jsx,\n  jsxs as jsxs2,\n  Fragment\n} from "react/jsx-runtime";');
  assert.match(out, /shared\["react\/jsx-runtime"\]/);
  assert.match(out, /const { jsx, jsxs: jsxs2, Fragment } = __shared_react_jsx_runtime_0;/);
});

test('imports of anything else are left alone', () => {
  const code = 'import { x } from "./local.js";\nimport fs from "node:fs";';
  assert.equal(run(code), code);
});

test('the same library imported twice gets two distinct names', () => {
  const out = run('import { a } from "antd";\nimport { b } from "antd";');
  assert.match(out, /const __shared_antd_0 = [^\n]*\nconst { a } = __shared_antd_0;\nconst __shared_antd_1 = [^\n]*\nconst { b } = __shared_antd_1;/);
});
