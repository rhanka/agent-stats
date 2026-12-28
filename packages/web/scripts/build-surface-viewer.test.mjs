import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { buildSurfaceViewer } from './build-surface-viewer.mjs';

function makeGraph(root, repoName) {
  const graphDir = path.join(root, repoName, '.engram');
  mkdirSync(graphDir, { recursive: true });
  const graphJson = path.join(graphDir, 'graph.json');
  writeFileSync(graphJson, '{"nodes":[],"edges":[]}');
  return { repoDir: path.join(root, repoName), graphJson };
}

function fakeRunner(failWhen) {
  const calls = [];
  return {
    calls,
    run(file, args) {
      calls.push({ file, args });
      if (failWhen?.(file, args)) throw new Error('engram exploded');
      // Emulate engram merge-graphs producing the requested graph file so
      // buildSurfaceViewer can stage it as Studio state.
      if (args[0] === 'merge-graphs') {
        const out = args[args.indexOf('--out') + 1];
        mkdirSync(path.dirname(out), { recursive: true });
        writeFileSync(out, '{"nodes":[],"links":[]}');
      }
    },
  };
}

describe('buildSurfaceViewer', () => {
  test('merges every configured graph.json and exports an Engram Studio bundle to the static surface path', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agent-stats-surface-test-'));
    const repoA = makeGraph(root, 'repo-a');
    const repoB = makeGraph(root, 'repo-b');
    const mergeGraphPath = path.join(root, 'surface.json');
    const viewerHtmlPath = path.join(root, 'static', 'surface', 'engram');
    const runner = fakeRunner();

    const result = buildSurfaceViewer(
      {
        cwd: root,
        graphInputs: [repoA.repoDir, repoB.graphJson],
        engramBin: 'engram-dev',
        mergeGraphPath,
        viewerHtmlPath,
      },
      runner,
    );

    expect(result.graphJsonPaths).toEqual([repoA.graphJson, repoB.graphJson]);
    expect(runner.calls).toEqual([
      {
        file: 'engram-dev',
        args: ['merge-graphs', repoA.graphJson, repoB.graphJson, '--out', mergeGraphPath],
      },
      {
        file: 'engram-dev',
        args: ['studio', 'export', viewerHtmlPath, '--state', path.join(root, 'surface-state')],
      },
    ]);
    expect(result.studioGraphPath).toBe(path.join(root, 'surface-state', 'graph.json'));
    expect(existsSync(result.studioGraphPath)).toBe(true);
  });

  test('supports passing an .engram directory and an export profile', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agent-stats-surface-test-'));
    const repo = makeGraph(root, 'repo-a');
    const runner = fakeRunner();

    buildSurfaceViewer(
      {
        cwd: root,
        graphInputs: [path.join(repo.repoDir, '.engram')],
        engramBin: 'engram',
        mergeGraphPath: path.join(root, 'surface.json'),
        profile: 'surface-union',
        viewerHtmlPath: path.join(root, 'static', 'surface', 'engram'),
      },
      runner,
    );

    expect(runner.calls[1]).toEqual({
      file: 'engram',
      args: [
        'studio',
        'export',
        path.join(root, 'static', 'surface', 'engram'),
        '--state',
        path.join(root, 'surface-state'),
        '--profile',
        'surface-union',
      ],
    });
  });

  test('throws a clear error and skips engram when a configured graph.json is missing', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agent-stats-surface-test-'));
    const repo = path.join(root, 'missing-repo');
    const runner = fakeRunner();

    expect(() =>
      buildSurfaceViewer(
        {
          cwd: root,
          graphInputs: [repo],
          engramBin: 'engram',
          mergeGraphPath: path.join(root, 'surface.json'),
          viewerHtmlPath: path.join(root, 'static', 'surface', 'engram'),
        },
        runner,
      ),
    ).toThrow(`Missing engram graph.json: ${path.join(repo, '.engram', 'graph.json')}`);
    expect(runner.calls).toEqual([]);
  });

  test('wraps engram command failures with the failed step name', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'agent-stats-surface-test-'));
    const repo = makeGraph(root, 'repo-a');
    const runner = fakeRunner((_, args) => args[0] === 'studio');

    expect(() =>
      buildSurfaceViewer(
        {
          cwd: root,
          graphInputs: [repo.repoDir],
          engramBin: 'engram',
          mergeGraphPath: path.join(root, 'surface.json'),
          viewerHtmlPath: path.join(root, 'static', 'surface', 'engram'),
        },
        runner,
      ),
    ).toThrow('engram studio export failed: engram exploded');
    expect(runner.calls).toHaveLength(2);
  });
});
