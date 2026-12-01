const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { pathToFileURL } = require('node:url');

function createLspClient(
  child,
  workspaceFolder,
  reportedWorkspaceFolders = [workspaceFolder]
) {
  let buffer = Buffer.alloc(0);
  let nextRequestId = 0;
  const pendingRequests = new Map();
  const events = [];

  const send = message => {
    const body = Buffer.from(JSON.stringify(message));
    child.stdin.write(Buffer.concat([
      Buffer.from(`Content-Length: ${body.length}\r\n\r\n`),
      body
    ]));
  };

  const request = (method, params) => {
    const id = `client-${++nextRequestId}`;
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        pendingRequests.delete(id);
        reject(new Error(`Timed out waiting for LSP request "${method}".`));
      }, 15000);
      pendingRequests.set(id, message => {
        clearTimeout(timeout);
        resolve(message);
      });
      send({ jsonrpc: '2.0', id, method, params });
    });
  };

  child.stdout.on('data', data => {
    buffer = Buffer.concat([buffer, data]);
    while (true) {
      const headerEnd = buffer.indexOf('\r\n\r\n');
      if (headerEnd < 0) {
        return;
      }
      const header = buffer.subarray(0, headerEnd).toString('ascii');
      const length = Number(header.match(/Content-Length: (\d+)/i)?.[1]);
      if (!Number.isFinite(length) || buffer.length < headerEnd + 4 + length) {
        return;
      }
      const message = JSON.parse(
        buffer.subarray(headerEnd + 4, headerEnd + 4 + length).toString('utf8')
      );
      buffer = buffer.subarray(headerEnd + 4 + length);

      if (message.id !== undefined && pendingRequests.has(message.id)) {
        pendingRequests.get(message.id)(message);
      }
      if (message.method === 'workspace/workspaceFolders') {
        send({
          jsonrpc: '2.0',
          id: message.id,
          result: reportedWorkspaceFolders
        });
      }
      if (
        message.method === 'window/logMessage' &&
        message.params.message.includes('[POP-LSP profile]')
      ) {
        events.push(
          JSON.parse(message.params.message.slice(
            message.params.message.indexOf('{')
          ))
        );
      }
    }
  });

  return { events, request, send };
}

async function waitForEvent(
  events,
  predicate,
  description,
  startIndex = 0
) {
  const deadline = Date.now() + 15000;
  while (Date.now() < deadline) {
    const match = events.slice(startIndex).find(predicate);
    if (match) {
      return match;
    }
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw new Error(`Timed out waiting for ${description}.`);
}

function writeWindows1252(filePath, contents) {
  fs.writeFileSync(filePath, Buffer.from(contents, 'latin1'));
}

test('indexes root POP files at startup when the client reports no workspace folders', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-startup-index-'));
  const sourcePath = path.join(workspace, 'types.pop');
  const sourceUri = pathToFileURL(sourcePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'startup-index-test'
  };
  fs.writeFileSync(sourcePath, 'Uma localização é uma estrutura.', 'utf8');

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder, []);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [],
      capabilities: {
        workspace: { workspaceFolders: true }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });

    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' && event.documents === 1,
      'the startup index of the unopened POP file'
    );
    const symbols = await client.request('workspace/symbol', {
      query: 'localização'
    });
    assert.ok(
      symbols.result.some(symbol =>
        symbol.name === 'localização' && symbol.location.uri === sourceUri
      )
    );

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('resolves only the requested statement and reuses its semantic result', async () => {
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), 'pop-lsp-lazy-semantic-')
  );
  const filePath = path.join(workspace, 'consumer.pop');
  const uri = pathToFileURL(filePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'lazy-semantic-test'
  };
  const source = [
    'Um byte é um byte.',
    'Rotina para que se some um byte denominado valor:',
    '  Retorne.',
    'Rotina para que se bar:',
    '  Retorne.',
    'Rotina para que se teste:',
    '  Some 1.',
    '  Bar.',
    '  Retorne.'
  ].join('\n');
  writeWindows1252(filePath, source);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });
  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 1,
      'the lazy semantic catalog'
    );
    const contextualParse = await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'contextual' &&
        event.documentUri === uri,
      'the structural contextual parse'
    );
    assert.ok(contextualParse.routineCallResolutionMs < 1);
    assert.equal(contextualParse.routineStatementsVisited, 0);

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri,
          languageId: 'portugues-puro',
          version: 1,
          text: source
        }
      }
    });
    const callOffset = source.indexOf('Some 1.');
    const callPosition = {
      line: source.slice(0, callOffset).split('\n').length - 1,
      character: callOffset - source.lastIndexOf('\n', callOffset) - 1
    };
    const [first, concurrent] = await Promise.all([
      client.request('textDocument/definition', {
        textDocument: { uri },
        position: callPosition
      }),
      client.request('textDocument/definition', {
        textDocument: { uri },
        position: callPosition
      })
    ]);
    assert.equal(first.result?.uri, uri);
    assert.equal(first.result?.range?.start?.line, 1);
    assert.deepEqual(concurrent.result, first.result);
    const statementResolutions = client.events.filter(event =>
      event.event === 'semantic-statement-resolution' &&
      event.documentUri === uri &&
      event.statementStart === callOffset
    );
    assert.equal(statementResolutions.length, 1);
    assert.ok(statementResolutions[0].pendingStatements > 0);

    await client.request('textDocument/definition', {
      textDocument: { uri },
      position: callPosition
    });
    assert.equal(
      client.events.filter(event =>
        event.event === 'semantic-statement-resolution' &&
        event.documentUri === uri &&
        event.statementStart === callOffset
      ).length,
      1
    );

    const changedSource = source.replace('  Bar.', '  Baz.');
    const editStartIndex = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri, version: 2 },
        contentChanges: [{ text: changedSource }]
      }
    });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the changed routine statement refresh',
      editStartIndex
    );
    const changedCallOffset = changedSource.indexOf('Baz.');
    const changedCallPosition = {
      line: changedSource.slice(0, changedCallOffset).split('\n').length - 1,
      character: changedCallOffset -
        changedSource.lastIndexOf('\n', changedCallOffset) - 1
    };
    const changedDefinition = await client.request(
      'textDocument/definition',
      {
        textDocument: { uri },
        position: changedCallPosition
      }
    );
    assert.ok(
      !changedDefinition.result ||
        (Array.isArray(changedDefinition.result) &&
          changedDefinition.result.length === 0)
    );
    assert.equal(
      client.events.slice(editStartIndex).filter(event =>
        event.event === 'semantic-statement-resolution' &&
        event.documentUri === uri &&
        event.statementStart === changedCallOffset
      ).length,
      1
    );

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('discards queued viewport analysis after the document changes', async () => {
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), 'pop-lsp-stale-semantic-')
  );
  const filePath = path.join(workspace, 'consumer.pop');
  const uri = pathToFileURL(filePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'stale-semantic-test'
  };
  const source = [
    'Rotina para que se bar:',
    '  Retorne.',
    'Rotina para que se teste:',
    ...Array.from({ length: 1000 }, () => '  Bar.'),
    '  Retorne.'
  ].join('\n');
  const changedSource = source.replaceAll('  Bar.', '  Baz.');
  writeWindows1252(filePath, source);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });
  const positionAt = (text, offset) => {
    const before = text.slice(0, offset);
    return {
      line: before.split('\n').length - 1,
      character: offset - before.lastIndexOf('\n') - 1
    };
  };

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 1,
      'the stale-work catalog'
    );
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri,
          languageId: 'portugues-puro',
          version: 1,
          text: source
        }
      }
    });
    await waitForEvent(
      client.events,
      event => event.event === 'document-update' &&
        event.openDocuments === 1,
      'the stale-work document open'
    );

    const firstCallOffset = source.indexOf('Bar.');
    const lastCallOffset = source.lastIndexOf('Bar.') + 'Bar.'.length;
    const firstCallPosition = positionAt(source, firstCallOffset);
    const firstResolution = await (async () => {
      client.send({
        jsonrpc: '2.0',
        method: 'pop/semanticViewport',
        params: {
          uri,
          version: 1,
          position: firstCallPosition,
          visibleRanges: [{
            start: firstCallPosition,
            end: positionAt(source, lastCallOffset)
          }]
        }
      });
      return waitForEvent(
        client.events,
        event => event.event === 'semantic-statement-resolution' &&
          event.documentUri === uri &&
          event.statementStart <= firstCallOffset &&
          event.statementEnd >= firstCallOffset,
        'the first viewport statement'
      );
    })();
    assert.equal(firstResolution.priority, 1);
    const editStartIndex = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri, version: 2 },
        contentChanges: [{ text: changedSource }]
      }
    });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the changed document refresh',
      editStartIndex
    );
    const resolutionCountAtRefresh = client.events.filter(event =>
      event.event === 'semantic-statement-resolution' &&
      event.documentUri === uri
    ).length;
    await new Promise(resolve => setTimeout(resolve, 100));
    const resolutionCountAfterEdit = client.events.filter(event =>
      event.event === 'semantic-statement-resolution' &&
      event.documentUri === uri
    ).length;
    assert.ok(resolutionCountAfterEdit < 1000);
    assert.equal(resolutionCountAfterEdit, resolutionCountAtRefresh);

    const changedCallOffset = changedSource.indexOf('Baz.');
    const definition = await client.request('textDocument/definition', {
      textDocument: { uri },
      position: positionAt(changedSource, changedCallOffset)
    });
    assert.equal(definition.result, null);
    assert.equal(
      client.events.slice(editStartIndex).filter(event =>
        event.event === 'semantic-statement-resolution' &&
        event.documentUri === uri &&
        event.statementStart === changedCallOffset
      ).length,
      1
    );

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('indexes sibling POP files when opening a file outside the workspace folder', async () => {
  const temporaryDirectory = fs.mkdtempSync(
    path.join(os.tmpdir(), 'pop-lsp-sibling-catalog-')
  );
  const workspace = path.join(temporaryDirectory, 'workspace');
  const sourceDirectory = path.join(temporaryDirectory, 'sources');
  const nestedDirectory = path.join(sourceDirectory, 'nested');
  fs.mkdirSync(workspace);
  fs.mkdirSync(nestedDirectory, { recursive: true });

  const openedPath = path.join(sourceDirectory, 'consumer.pop');
  const siblingPath = path.join(sourceDirectory, 'types.pop');
  const nestedPath = path.join(nestedDirectory, 'nested.pop');
  const openedUri = pathToFileURL(openedPath).toString();
  const siblingUri = pathToFileURL(siblingPath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'sibling-catalog-test'
  };
  const openedSource = [
    'Um cliente é uma localização.',
    'Rotina para que se teste:',
    '  Execute algo.',
    '  Empilhe a configuração.',
    '  Retorne.'
  ].join('\n');
  writeWindows1252(openedPath, openedSource);
  writeWindows1252(siblingPath, [
    'Uma localização é uma estrutura.',
    'A configuração é um byte.',
    'Rotina para que se execute algo:',
    '  Retorne.'
  ].join('\n'));
  writeWindows1252(nestedPath, 'Um tipo aninhado é um byte.');

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });

    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 0,
      'the empty workspace catalog'
    );
    const refreshStartIndex = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: openedUri,
          languageId: 'portugues-puro',
          version: 1,
          text: openedSource
        }
      }
    });

    const refresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.requestId === 0 &&
        event.documents === 2,
      'the opened file and its same-directory sibling catalog',
      refreshStartIndex
    );
    assert.equal(refresh.documents, 2);

    for (const needle of ['localização', 'Execute algo', 'configuração']) {
      const referenceOffset = openedSource.indexOf(needle);
      const definition = await client.request('textDocument/definition', {
        textDocument: { uri: openedUri },
        position: {
          line: openedSource.slice(0, referenceOffset).split('\n').length - 1,
          character: referenceOffset -
            openedSource.lastIndexOf('\n', referenceOffset) - 1
        }
      });
      const definitionLocations = Array.isArray(definition.result)
        ? definition.result
        : definition.result
          ? [definition.result]
          : [];
      assert.ok(
        definitionLocations.some(location => location.uri === siblingUri),
        `Expected "${needle}" to resolve in ${siblingUri}, got ${JSON.stringify(definitionLocations)}`
      );
    }

    const nestedSymbols = await client.request('workspace/symbol', {
      query: 'aninhado'
    });
    assert.equal(
      nestedSymbols.result.some(symbol =>
        symbol.location.uri === pathToFileURL(nestedPath).toString()
      ),
      false
    );

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test('rebuilds contextual catalogs without eagerly resolving statements', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-context-'));
  const alphaPath = path.join(workspace, 'alpha.pop');
  const betaPath = path.join(workspace, 'beta.pop');
  const gammaPath = path.join(workspace, 'gamma.pop');
  const alphaUri = pathToFileURL(alphaPath).toString();
  const betaUri = pathToFileURL(betaPath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'selective-context-test'
  };
  const initialAlpha = 'Uma alfa é um tipo ausente.';
  const initialBeta = 'Um beta é uma alfa.';
  const initialGamma = 'Uma gama é um byte.';
  writeWindows1252(alphaPath, initialAlpha);
  writeWindows1252(betaPath, initialBeta);
  writeWindows1252(gammaPath, initialGamma);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });

    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });

    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 3 &&
        event.sourceChanges === 3,
      'the initial three-document workspace analysis'
    );

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: alphaUri,
          languageId: 'portugues-puro',
          version: 1,
          text: initialAlpha
        }
      }
    });
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: betaUri,
          languageId: 'portugues-puro',
          version: 1,
          text: initialBeta
        }
      }
    });
    await waitForEvent(
      client.events,
      event => event.event === 'document-update' &&
        event.openDocuments === 2,
      'the two open document updates'
    );

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: alphaUri, version: 2 },
        contentChanges: [{ text: 'Uma alfa é um byte.' }]
      }
    });
    const diagnosticRefresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the diagnostic-bearing declaration refresh'
    );
    assert.equal(diagnosticRefresh.contextualParseCount, 3);
    assert.equal(diagnosticRefresh.selectiveContextCacheHits, 0);

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: alphaUri, version: 3 },
        contentChanges: [{ text: 'Uma alfa final é um byte.' }]
      }
    });
    const selectiveStartIndex = client.events.length;
    const selectiveRefresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the second contextual catalog refresh',
      selectiveStartIndex
    );
    assert.equal(selectiveRefresh.documents, 3);
    assert.equal(selectiveRefresh.contextualParseCount, 3);
    assert.equal(selectiveRefresh.selectiveContextCacheHits, 0);
    const refreshedParses = client.events.slice(selectiveStartIndex).filter(
      event => event.event === 'document-parse' &&
        event.pass === 'contextual'
    );
    assert.equal(refreshedParses.length, 3);
    assert.ok(refreshedParses.every(event => event.routineStatementsVisited === 0));
    const regionGraphProfile = client.events.slice(selectiveStartIndex).find(
      event => event.event === 'declaration-region-graph'
    );
    assert.ok(regionGraphProfile);
    assert.ok(regionGraphProfile.durationMs >= 0);
    assert.ok(regionGraphProfile.regions > 0);
    assert.ok(regionGraphProfile.dependencyEdges > 0);

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('provides cached semantic tokens only for simple type declarations', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-semantic-tokens-'));
  const filePath = path.join(workspace, 'types.pop');
  const uri = pathToFileURL(filePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'semantic-token-test'
  };
  const source = [
    'Um [comentário] nome [comentário] do tipo [comentário] derivado é [comentário] um nome [comentário] do tipo base.',
    'Uma',
    '  coisa derivada',
    '  são',
    '  uns tipos',
    '  base.',
    'Um pchar é um ponteiro para um byte.',
    'Um centímetro são 254/100 polegadas.',
    'Uma word é uma estrutura com Um byte denominado byte inicial.'
  ].join('\n');
  writeWindows1252(filePath, source);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: process.env,
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    const legend =
      initialize.result?.capabilities.semanticTokensProvider?.legend;
    assert.deepEqual(legend?.tokenTypes, [
      'popTypeArticle',
      'popTypeDeclarationName',
      'popSimpleTypeOperator',
      'popTypeTerminator'
    ]);

    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri,
          languageId: 'portugues-puro',
          version: 1,
          text: source
        }
      }
    });
    const first = await client.request(
      'textDocument/semanticTokens/full',
      { textDocument: { uri } }
    );
    const second = await client.request(
      'textDocument/semanticTokens/full',
      { textDocument: { uri } }
    );
    assert.deepEqual(second.result, first.result);
    const changedSource = source.replace(
      'nome [comentário] do tipo [comentário] derivado',
      'novo'
    );
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri, version: 2 },
        contentChanges: [{ text: changedSource }]
      }
    });
    const changedTokens = await client.request(
      'textDocument/semanticTokens/full',
      { textDocument: { uri } }
    );
    assert.notDeepEqual(changedTokens.result, first.result);

    const tokensByLine = new Map();
    let line = 0;
    let character = 0;
    const data = first.result.data;
    for (let index = 0; index < data.length; index += 5) {
      const deltaLine = data[index];
      line += deltaLine;
      character = deltaLine === 0
        ? character + data[index + 1]
        : data[index + 1];
      const tokenText = source.split('\n')[line].slice(
        character,
        character + data[index + 2]
      );
      const type = legend.tokenTypes[data[index + 3]];
      const lineTokens = tokensByLine.get(line) ?? [];
      lineTokens.push({ text: tokenText, type });
      tokensByLine.set(line, lineTokens);
    }
    assert.deepEqual(tokensByLine.get(0), [
      { text: 'Um', type: 'popTypeArticle' },
      { text: 'nome', type: 'popTypeDeclarationName' },
      { text: 'do', type: 'popTypeDeclarationName' },
      { text: 'tipo', type: 'popTypeDeclarationName' },
      { text: 'derivado', type: 'popTypeDeclarationName' },
      { text: 'é', type: 'popSimpleTypeOperator' },
      { text: 'um', type: 'popTypeArticle' },
      { text: '.', type: 'popTypeTerminator' }
    ]);
    assert.deepEqual(tokensByLine.get(1), [
      { text: 'Uma', type: 'popTypeArticle' }
    ]);
    assert.deepEqual(tokensByLine.get(2), [
      { text: 'coisa', type: 'popTypeDeclarationName' },
      { text: 'derivada', type: 'popTypeDeclarationName' }
    ]);
    assert.deepEqual(tokensByLine.get(3), [
      { text: 'são', type: 'popSimpleTypeOperator' }
    ]);
    assert.deepEqual(tokensByLine.get(4), [
      { text: 'uns', type: 'popTypeArticle' }
    ]);
    assert.deepEqual(tokensByLine.get(5), [
      { text: '.', type: 'popTypeTerminator' }
    ]);
    for (const excludedLine of [6, 7, 8]) {
      assert.equal(tokensByLine.has(excludedLine), false);
    }
  } finally {
    if (child.exitCode === null) {
      client.send({ jsonrpc: '2.0', method: 'exit', params: {} });
      child.kill();
      await once(child, 'exit');
    }
    fs.rmSync(workspace, { recursive: true, force: true });
    if (stderr) {
      assert.fail(stderr);
    }
  }
});

test('keeps body-only edits out of unchanged contextual documents', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-body-edit-'));
  const invalidPath = path.join(workspace, 'invalid.pop');
  const routinePath = path.join(workspace, 'routine.pop');
  const invalidUri = pathToFileURL(invalidPath).toString();
  const routineUri = pathToFileURL(routinePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'body-only-incremental-test'
  };
  const invalidSource = 'Uma alfa é um tipo ausente.';
  const initialRoutine = [
    'Um valor é um byte.',
    'Rotina para que se altere:',
    '  Retorne.'
  ].join('\n');
  writeWindows1252(invalidPath, invalidSource);
  writeWindows1252(routinePath, initialRoutine);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });

    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 2 &&
        event.sourceChanges === 2,
      'initial analysis with an unrelated diagnostic'
    );

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: invalidUri,
          languageId: 'portugues-puro',
          version: 1,
          text: invalidSource
        }
      }
    });
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: routineUri,
          languageId: 'portugues-puro',
          version: 1,
          text: initialRoutine
        }
      }
    });
    const changedRoutine = [
      'Um valor é um byte.',
      'Rotina para que se altere:',
      '  Atribua 1 para o valor.'
    ].join('\n');
    const startIndex = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: routineUri, version: 2 },
        contentChanges: [{ text: changedRoutine }]
      }
    });

    const refresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'incremental reuse for a body-only change',
      startIndex
    );
    assert.equal(refresh.documents, 2);
    assert.equal(refresh.contextualParseCount, 1);
    assert.equal(refresh.selectiveContextCacheHits, 0);

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('keeps routine bodies unresolved across edits until requested', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-routine-checkpoint-'));
  const routinePath = path.join(workspace, 'routine.pop');
  const routineUri = pathToFileURL(routinePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'routine-checkpoint-test'
  };
  const initialSource = [
    'Uma pessoa é uma estrutura.',
    'O usuário é uma pessoa.',
    'Rotina para que se primeira:',
    '  Retorne.',
    'Rotina para que se segunda:',
    '  Retorne.',
    'Rotina para que se chamadora:',
    '  Segunda.',
    '  Retorne.',
    'Rotina para que se independente:',
    '  Retorne.'
  ].join('\n');
  const changedSource = initialSource.replace(
    'Rotina para que se segunda:\n  Retorne.',
    'Rotina para que se segunda:\n  Pare.'
  );
  writeWindows1252(routinePath, initialSource);

  const childEnvironment = {
    ...process.env,
    POP_LSP_PROFILE: '1',
    POP_LSP_VERIFY_INCREMENTAL_ROUTINES: '1',
    POP_LSP_INCREMENTAL_DECLARATIONS: '1',
    POP_LSP_VERIFY_INCREMENTAL_DECLARATIONS: '1'
  };
  delete childEnvironment.POP_LSP_INCREMENTAL_ROUTINES;
  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: childEnvironment,
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 1,
      'the initial clean routine analysis'
    );
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didOpen',
      params: {
        textDocument: {
          uri: routineUri,
          languageId: 'portugues-puro',
          version: 1,
          text: initialSource
        }
      }
    });

    const startIndex = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: routineUri, version: 2 },
        contentChanges: [{ text: changedSource }]
      }
    });
    const contextualParse = await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'contextual' &&
        event.documentUri === routineUri &&
        event.sourceCodeUnits === changedSource.length,
      'the edited document contextual parse',
      startIndex
    );
    assert.equal(contextualParse.reusedRoutineCount, 0);
    assert.equal(contextualParse.reusedSemanticRegionCount, 2);
    assert.equal(contextualParse.routineStatementsVisited, 0);
    assert.equal(contextualParse.declarationResolutionStrategy, 'worklist');
    assert.equal(contextualParse.routineVerificationStatus, 'not-requested');
    assert.equal(contextualParse.incrementalVerificationStatus, 'matched');
    const baseParse = await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'base' &&
        event.documentUri === routineUri &&
        event.sourceCodeUnits === changedSource.length,
      'the edited document base parse',
      startIndex
    );
    assert.equal(baseParse.reusedDeclarationCount, 2);
    for (const phase of [
      'a análise léxica e o mascaramento de comentários',
      'a análise sintática',
      'a construção do catálogo de símbolos',
      'a resolução de dependências entre tipos',
      'a resolução de chamadas de rotinas'
    ]) {
      assert.ok(client.events.some(event =>
        event.event === 'stage-progress' &&
        event.documentUri === routineUri &&
        event.phase === phase &&
        event.state === 'start'
      ), `missing start log for ${phase}`);
      assert.ok(client.events.some(event =>
        event.event === 'stage-progress' &&
        event.documentUri === routineUri &&
        event.phase === phase &&
        event.state === 'finish' &&
        typeof event.durationMs === 'number'
      ), `missing completion log for ${phase}`);
    }
    const refresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the routine-checkpoint refresh',
      startIndex
    );
    assert.equal(refresh.contextualParseCount, 1);

    const symbols = await client.request('textDocument/documentSymbol', {
      textDocument: { uri: routineUri }
    });
    assert.equal(symbols.error, undefined);
    assert.equal(symbols.result.length, 6);

    const changedHeaderSource = changedSource.replace(
      'Rotina para que se segunda:',
      'Rotina para que se terceira:'
    );
    const headerEditStart = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: routineUri, version: 3 },
        contentChanges: [{ text: changedHeaderSource }]
      }
    });
    const headerParse = await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'contextual' &&
        event.documentUri === routineUri &&
        event.sourceCodeUnits === changedHeaderSource.length,
      'the routine-header edit parse',
      headerEditStart
    );
    assert.equal(headerParse.reusedRoutineCount, 0);
    assert.equal(headerParse.routineStatementsVisited, 0);

    const shiftedSource = `\n${changedHeaderSource}`;
    const shiftEditStart = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: routineUri, version: 4 },
        contentChanges: [{ text: shiftedSource }]
      }
    });
    const shiftedParse = await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'contextual' &&
        event.documentUri === routineUri &&
        event.sourceCodeUnits === shiftedSource.length,
      'the offset-shifted routine parse',
      shiftEditStart
    );
    assert.equal(shiftedParse.reusedRoutineCount, 0);
    assert.equal(shiftedParse.routineStatementsVisited, 0);

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('treats declaration whitespace as non-semantic but preserves literal spaces', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-declaration-whitespace-'));
  const declarationsPath = path.join(workspace, 'declarations.pop');
  const consumerPath = path.join(workspace, 'consumer.pop');
  const declarationsUri = pathToFileURL(declarationsPath).toString();
  const consumerUri = pathToFileURL(consumerPath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'declaration-whitespace-test'
  };
  const initialDeclarations = [
    'Uma pessoa é uma estrutura com um byte denominado idade.',
    'Uma string é uma estrutura.',
    'O padrão é uma string igual a "a  b".',
    'Rotina para que se consulte:',
    '  Retorne.'
  ].join('\n');
  const consumerSource = [
    'Um cliente é uma pessoa.',
    'O texto é uma string.',
    'Rotina para que se copie:',
    '  Atribua o padrão para o texto.',
    '  Retorne.'
  ].join('\n');
  const whitespaceChangedDeclarations = [
    'Uma pessoa é uma',
    '  estrutura com um byte',
    '  denominado idade.',
    'Uma string é uma estrutura.',
    'O padrão é uma string igual a "a  b".',
    '',
    'Rotina para que se consulte:',
    '  Retorne.'
  ].join('\n');
  const literalChangedDeclarations = whitespaceChangedDeclarations.replace(
    '"a  b"',
    '"a b"'
  );
  writeWindows1252(declarationsPath, initialDeclarations);
  writeWindows1252(consumerPath, consumerSource);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: {
        ...process.env,
        POP_LSP_PROFILE: '1',
        POP_LSP_INCREMENTAL_ROUTINES: '1',
        POP_LSP_VERIFY_INCREMENTAL_ROUTINES: '1'
      },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 2,
      'the initial declaration dependency analysis'
    );
    for (const [uri, text] of [
      [declarationsUri, initialDeclarations],
      [consumerUri, consumerSource]
    ]) {
      client.send({
        jsonrpc: '2.0',
        method: 'textDocument/didOpen',
        params: {
          textDocument: {
            uri,
            languageId: 'portugues-puro',
            version: 1,
            text
          }
        }
      });
    }

    const whitespaceStart = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: declarationsUri, version: 2 },
        contentChanges: [{ text: whitespaceChangedDeclarations }]
      }
    });
    const whitespaceRefresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the declaration-whitespace refresh',
      whitespaceStart
    );
    assert.equal(whitespaceRefresh.contextualParseCount, 2);
    assert.equal(whitespaceRefresh.selectiveContextCacheHits, 0);
    const whitespaceParse = client.events.find(event =>
      event.event === 'document-parse' &&
      event.pass === 'contextual' &&
      event.documentUri === declarationsUri &&
      event.sourceCodeUnits === whitespaceChangedDeclarations.length
    );
    assert.equal(whitespaceParse.reusedRoutineCount, 0);
    assert.equal(whitespaceParse.routineStatementsVisited, 0);
    assert.equal(whitespaceParse.routineVerificationStatus, 'not-requested');

    const literalStart = client.events.length;
    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri: declarationsUri, version: 3 },
        contentChanges: [{ text: literalChangedDeclarations }]
      }
    });
    const literalRefresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.sourceChanges === 1,
      'the string-literal-change refresh',
      literalStart
    );
    assert.equal(literalRefresh.contextualParseCount, 2);
    assert.equal(literalRefresh.selectiveContextCacheHits, 0);

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('excludes the current document base routines from contextual candidates', async () => {
  const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-catalog-'));
  const librarySource = [
    'Rotina para que se bar:',
    '  Retorne.'
  ].join('\n');
  const source = [
    'Rotina para que se some um byte:',
    '  Retorne.',
    'Rotina para que se teste:',
    '  Some 1.',
    '  Bar.',
    '  Retorne.'
  ].join('\n');
  const filePath = path.join(workspace, 'routines.pop');
  const libraryPath = path.join(workspace, 'library.pop');
  const uri = pathToFileURL(filePath).toString();
  const openedUri = uri.replace(/^file:\/\/\/([A-Za-z]):/u, 'file:///$1%3A');
  const libraryUri = pathToFileURL(libraryPath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'routine-catalog-test'
  };
  writeWindows1252(filePath, source);
  writeWindows1252(libraryPath, librarySource);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    {
      env: { ...process.env, POP_LSP_PROFILE: '1' },
      stdio: ['pipe', 'pipe', 'pipe']
    }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: {
        workspace: { workspaceFolders: { supported: true } }
      }
    });

    test('shows distinct hover prefixes for boolean functions and routines', async () => {
      const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-routine-hover-'));
      const filePath = path.join(workspace, 'routines.pop');
      const uri = pathToFileURL(filePath).toString();
      const workspaceFolder = {
        uri: pathToFileURL(workspace).toString(),
        name: 'routine-hover-test'
      };
      const source = [
        'Um número é uma estrutura.',
        'Um segundo número é um número.',
        'Um número base é uma estrutura com um byte denominado primeiro byte.',
        'Um número identificador é um número base.',
        'Um módulo é uma estrutura com um número identificador denominado número identificador.',
        'Uma base estruturada é uma estrutura com um byte denominado campo base.',
        'Um tipo derivado é uma base estruturada com um byte denominado campo próprio.',
        'Um ponteiro é uma estrutura com 4 bytes.',
        'Uma coisa é uma estrutura com um número denominado valor.',
        'Uma lista estruturada é uma estrutura.',
        'Uma lista é um ponteiro para uma lista estruturada.',
        'Uma linha de texto é uma estrutura.',
        'O resultado é uma linha de texto.',
        'O valor global é um tipo derivado com um byte denominado campo global.',
        'A lista atual é uma lista.',
        'Função para que se determine se um número é um segundo número: Diga sim.',
        'Função para que se atribua o valor duma coisa para um número: Retorne.',
        'Rotina para que se faça algo: Retorne.',
        'Rotina para que se use um ponteiro: Retorne.',
        'Rotina para que se use um tipo derivado:',
        '  Atribua 0 para um tipo derivado denominado contagem.',
        '  Atribua 1 para o número identificador deste módulo.',
        'Rotina para que se teste um número:',
        '  Se o número for um segundo número, retorne.',
        '  Preserve o número.',
        '  Itere.',
        '    Pare.',
        '  Reitere.',
        '  Processe "biblioteca.dll" "função.dll".',
        '  Decodifique $DEADBEEF.',
        '  Empilhe 123.',
        '  Empilhe o número.',
        '  Atribua a primeira linha de texto desta lista atual para o resultado.',
        '  Atribua a última linha de texto desta lista atual para o resultado.',
        '  Atribua a próxima linha de texto desta lista atual para o resultado.',
        '  Atribua a linha de texto anterior desta lista atual para o resultado.',
        ...['o', 'a', 'os', 'as', 'este', 'esta', 'estes', 'estas'].map(word =>
          `  Escreva ${word} valor para StdOut.`
        ),
        ...['um', 'uma', 'uns', 'umas', 'esse', 'essa', 'esses', 'essas'].map(word =>
          `  Escreva ${word} valor para StdOut.`
        ),
        ...['deste', 'desta', 'destes', 'destas', 'dum', 'duma', 'duns', 'dumas'].map(word =>
          `  Escreva o nome ${word} cliente para StdOut.`
        ),
        '  Escreva o endereçamento dum byte para StdOut.',
        '  Escreva a magnitude dum byte para StdOut.',
        '  Escreva "este" para StdOut.',
        '  \\ magnitude',
        '  Retorne.'
      ].join('\n');
      writeWindows1252(filePath, source);

      const child = spawn(
        process.execPath,
        [path.resolve(__dirname, '../out/server.js'), '--stdio'],
        {
          env: { ...process.env, POP_LSP_PROFILE: '1' },
          stdio: ['pipe', 'pipe', 'pipe']
        }
      );
      const client = createLspClient(child, workspaceFolder);
      let stderr = '';
      child.stderr.on('data', data => {
        stderr += data.toString();
      });

      try {
        const initialize = await client.request('initialize', {
          processId: process.pid,
          rootUri: workspaceFolder.uri,
          workspaceFolders: [workspaceFolder],
          capabilities: {
            workspace: { workspaceFolders: { supported: true } }
          }
        });
        assert.ok(initialize.result);
        client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
        client.send({
          jsonrpc: '2.0',
          method: 'textDocument/didOpen',
          params: {
            textDocument: {
              uri,
              languageId: 'portugues-puro',
              version: 1,
              text: source
            }
          }
        });

        await waitForEvent(
          client.events,
          event => event.event === 'document-parse' &&
            event.pass === 'contextual' &&
            event.documentUri === uri,
          'the routine hover document analysis'
        );

        for (const [needle, expected] of [
          ['faça algo', 'Rotina para que se'],
          ['for um segundo número', 'Função para que se determine se']
        ]) {
          const offset = source.indexOf(needle);
          const position = {
            line: source.slice(0, offset).split('\n').length - 1,
            character: offset - source.lastIndexOf('\n', offset) - 1
          };
          const hover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position
          });
          assert.match(hover.result?.contents?.value ?? '', new RegExp(expected));
        }

        const derivedTypeOffset = source.indexOf(
          'tipo derivado',
          source.indexOf('Rotina para que se use um tipo derivado')
        );
        const derivedTypePosition = {
          line: source.slice(0, derivedTypeOffset).split('\n').length - 1,
          character: derivedTypeOffset - source.lastIndexOf('\n', derivedTypeOffset) - 1
        };
        const derivedTypeHover = await client.request('textDocument/hover', {
          textDocument: { uri },
          position: derivedTypePosition
        });
        const derivedTypeContents = derivedTypeHover.result?.contents?.value ?? '';
        for (const expected of [
          'Tipo base: `base estruturada`.',
          '**Campos**',
          '- `byte` campo próprio',
          '- `byte` campo base'
        ]) {
          assert.ok(
            derivedTypeContents.includes(expected),
            `Expected derived type hover to include "${expected}", received: ${derivedTypeContents}`
          );
        }

        for (const [needle, expectedContext] of [
          ['valor global', 'Variável global'],
          ['contagem', 'Variável local']
        ]) {
          const variableOffset = source.indexOf(needle);
          const variablePosition = {
            line: source.slice(0, variableOffset).split('\n').length - 1,
            character: variableOffset - source.lastIndexOf('\n', variableOffset) - 1
          };
          const variableHover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position: variablePosition
          });
          const variableContents = variableHover.result?.contents?.value ?? '';
          for (const expected of [
            expectedContext,
            'Tipo: `tipo derivado`',
            '**Campos**',
            '- `byte` campo próprio',
            '- `byte` campo base'
          ]) {
            assert.ok(
              variableContents.includes(expected),
              `Expected ${expectedContext.toLowerCase()} hover to include "${expected}", received: ${variableContents}`
            );
          }
        }

        const fieldAccessOffset = source.indexOf(
          'número identificador deste módulo',
          source.indexOf('Atribua 1 para')
        );
        const fieldAccessPosition = {
          line: source.slice(0, fieldAccessOffset).split('\n').length - 1,
          character: fieldAccessOffset - source.lastIndexOf('\n', fieldAccessOffset) - 1
        };
        const fieldHover = await client.request('textDocument/hover', {
          textDocument: { uri },
          position: fieldAccessPosition
        });
        const fieldContents = fieldHover.result?.contents?.value ?? '';
        for (const expected of [
          'Campo',
          'Tipo: `número identificador`',
          '**Campos**',
          '- `byte` primeiro byte'
        ]) {
          assert.ok(
            fieldContents.includes(expected),
            `Expected field hover to include "${expected}", received: ${fieldContents}`
          );
        }

        const parameterOffset = source.indexOf(
          'ponteiro:',
          source.indexOf('Rotina para que se use')
        );
        const parameterPosition = {
          line: source.slice(0, parameterOffset).split('\n').length - 1,
          character: parameterOffset - source.lastIndexOf('\n', parameterOffset) - 1
        };
        const parameterHover = await client.request('textDocument/hover', {
          textDocument: { uri },
          position: parameterPosition
        });
        const parameterContents = parameterHover.result?.contents?.value ?? '';
        for (const expected of [
          'Parâmetro',
          'Tipo: `ponteiro`',
          'Tipo base: `estrutura`.',
          '**Campos**',
          '- `bytes` 4'
        ]) {
          assert.ok(
            parameterContents.includes(expected),
            `Expected parameter hover to include "${expected}", received: ${parameterContents}`
          );
        }

        const routineStart = source.indexOf('Rotina para que se teste');
        for (const [needle, expected] of [
          ['Itere.', ['inicia um laço de repetição']],
          ['Reitere.', ['início do laço de repetição atual']],
          ['Pare.', ['abandona o laço de repetição atual']],
          ['Retorne.', ['devolve o controle de execução']],
          ['Processe', [
            'Processe "biblioteca.dll" "função.dll".',
            'Processe o ponteiro.'
          ]],
          ['Decodifique', [
            'Decodifique $DEADBEEF.',
            'Decodifique $BebaCafe.'
          ]],
          ['Empilhe', [
            'empilha na pilha (*stack*) um valor de 1, 2 ou 4 bytes',
            'Empilhe 123.',
            'Empilhe a variável.'
          ]],
          ['Preserve', [
            'cópia temporária do parâmetro',
            'Preserve o identificador.'
          ]]
        ]) {
          const offset = source.indexOf(needle, routineStart);
          const position = {
            line: source.slice(0, offset).split('\n').length - 1,
            character: offset - source.lastIndexOf('\n', offset) - 1
          };
          const hover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position
          });
          const contents = hover.result?.contents?.value ?? '';
          for (const expectedText of expected) {
            assert.ok(
              contents.includes(expectedText),
              `Expected hover for ${needle} to include "${expectedText}", received: ${contents}`
            );
          }
        }

        const keywordHoverChecks = [
          ...['o', 'a', 'os', 'as', 'este', 'esta', 'estes', 'estas'].map(word => [
            `Escreva ${word} valor`,
            word,
            'Declarar uma variável global'
          ]),
          ...['um', 'uma', 'uns', 'umas', 'esse', 'essa', 'esses', 'essas'].map(word => [
            `Escreva ${word} valor`,
            word,
            'declarar um novo tipo'
          ]),
          ...['deste', 'desta', 'destes', 'destas'].map(word => [
            `Escreva o nome ${word} cliente`,
            word,
            'acessar um campo de lista ou estrutura'
          ]),
          ...['dum', 'duma', 'duns', 'dumas'].map(word => [
            `Escreva o nome ${word} cliente`,
            word,
            'criar um tipo estruturado'
          ]),
          ['Escreva o endereçamento dum byte', 'endereçamento', 'obter o endereço'],
          ['Escreva a magnitude dum byte', 'magnitude', 'tamanho (em bytes)'],
          ['Atribua a primeira linha de texto', 'primeira', 'acessar campos de listas'],
          ['Atribua a última linha de texto', 'última', 'acessar campos de listas'],
          ['Atribua a próxima linha de texto', 'próxima', 'acessar campos de listas'],
          ['Atribua a linha de texto anterior', 'anterior', 'acessar campos de listas']
        ];
        for (const [needle, word, expected] of keywordHoverChecks) {
          const phraseOffset = source.indexOf(needle, routineStart);
          const wordOffset = needle.startsWith('Escreva ') && word.length === 1
            ? 'Escreva '.length
            : needle.indexOf(word);
          const offset = phraseOffset + wordOffset;
          const position = {
            line: source.slice(0, offset).split('\n').length - 1,
            character: offset - source.lastIndexOf('\n', offset) - 1
          };
          const hover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position
          });
          assert.ok(
            hover.result?.contents?.value?.includes(expected),
            `Expected hover for ${word} to include "${expected}", received: ${hover.result?.contents?.value}`
          );
        }

        for (const [needle, relativeOffset] of [
          ['"este"', 1],
          ['\\ magnitude', 2]
        ]) {
          const offset = source.indexOf(needle, routineStart) + relativeOffset;
          const position = {
            line: source.slice(0, offset).split('\n').length - 1,
            character: offset - source.lastIndexOf('\n', offset) - 1
          };
          const hover = await client.request('textDocument/hover', {
            textDocument: { uri },
            position
          });
          assert.equal(hover.result, null);
        }

        await client.request('shutdown', null);
        client.send({ jsonrpc: '2.0', method: 'exit', params: null });
        await once(child, 'close');
      } catch (error) {
        child.stdin.end();
        if (child.exitCode === null) {
          child.kill();
          await once(child, 'close');
        }
        throw new Error(
          `${error instanceof Error ? error.message : String(error)}\n${stderr}`
        );
      } finally {
        fs.rmSync(workspace, { recursive: true, force: true });
      }
    });

    test('reuses declarations outside the cross-document semantic dependency closure', async () => {
      const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'pop-lsp-semantic-worklist-'));
      const typesPath = path.join(workspace, 'types.pop');
      const consumerPath = path.join(workspace, 'consumer.pop');
      const typesUri = pathToFileURL(typesPath).toString();
      const consumerUri = pathToFileURL(consumerPath).toString();
      const workspaceFolder = {
        uri: pathToFileURL(workspace).toString(),
        name: 'semantic-worklist-test'
      };
      const initialTypes = [
        'Uma pessoa é uma estrutura.',
        'Uma palavra é um byte.'
      ].join('\n');
      const changedTypes = initialTypes.replace(
        'Uma pessoa é uma estrutura.',
        'Uma pessoa é um byte.'
      );
      const consumerSource = [
        'Um cliente é uma pessoa.',
        'Uma letra é uma palavra.'
      ].join('\n');
      writeWindows1252(typesPath, initialTypes);
      writeWindows1252(consumerPath, consumerSource);

      const child = spawn(
        process.execPath,
        [path.resolve(__dirname, '../out/server.js'), '--stdio'],
        {
          env: {
            ...process.env,
            POP_LSP_PROFILE: '1',
            POP_LSP_INCREMENTAL_DECLARATIONS: '1',
            POP_LSP_VERIFY_INCREMENTAL_DECLARATIONS: '1'
          },
          stdio: ['pipe', 'pipe', 'pipe']
        }
      );
      const client = createLspClient(child, workspaceFolder);
      let stderr = '';
      child.stderr.on('data', data => {
        stderr += data.toString();
      });

      try {
        const initialize = await client.request('initialize', {
          processId: process.pid,
          rootUri: workspaceFolder.uri,
          workspaceFolders: [workspaceFolder],
          capabilities: {
            workspace: { workspaceFolders: { supported: true } }
          }
        });
        assert.ok(initialize.result);
        client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
        await waitForEvent(
          client.events,
          event => event.event === 'workspace-refresh' &&
            event.documents === 2,
          'the initial two-document semantic catalog'
        );
        client.send({
          jsonrpc: '2.0',
          method: 'textDocument/didOpen',
          params: {
            textDocument: {
              uri: typesUri,
              languageId: 'portugues-puro',
              version: 1,
              text: initialTypes
            }
          }
        });
        const startIndex = client.events.length;
        client.send({
          jsonrpc: '2.0',
          method: 'textDocument/didChange',
          params: {
            textDocument: { uri: typesUri, version: 2 },
            contentChanges: [{ text: changedTypes }]
          }
        });
        const refresh = await waitForEvent(
          client.events,
          event => event.event === 'workspace-refresh' &&
            event.sourceChanges === 1,
          'the cross-document type dependency refresh',
          startIndex
        );
        assert.equal(refresh.contextualParseCount, 2);
        const contextualParses = client.events.slice(startIndex).filter(event =>
          event.event === 'document-parse' &&
          event.pass === 'contextual' &&
          event.requestId === refresh.requestId &&
          (event.documentUri === typesUri || event.documentUri === consumerUri) &&
          event.sourceCodeUnits > 0
        );
        const typesParse = contextualParses.find(event =>
          event.documentUri === typesUri &&
          event.sourceCodeUnits === changedTypes.length
        );
        const consumerParse = contextualParses.find(event =>
          event.documentUri === consumerUri &&
          event.sourceCodeUnits === consumerSource.length
        );
        assert.ok(typesParse);
        assert.ok(consumerParse);
        assert.equal(typesParse.reusedSemanticRegionCount, 1);
        assert.equal(consumerParse.reusedSemanticRegionCount, 1);
        assert.equal(typesParse.incrementalVerificationStatus, 'matched');
        assert.equal(consumerParse.incrementalVerificationStatus, 'matched');

        client.send({
          jsonrpc: '2.0',
          method: 'textDocument/didOpen',
          params: {
            textDocument: {
              uri: consumerUri,
              languageId: 'portugues-puro',
              version: 1,
              text: consumerSource
            }
          }
        });
        const clientOffset = consumerSource.indexOf('pessoa');
        const definition = await client.request('textDocument/definition', {
          textDocument: { uri: consumerUri },
          position: {
            line: 0,
            character: clientOffset
          }
        });
        const locations = Array.isArray(definition.result)
          ? definition.result
          : definition.result
            ? [definition.result]
            : [];
        assert.ok(locations.some(location => location.uri === typesUri));

        await client.request('shutdown', null);
        client.send({ jsonrpc: '2.0', method: 'exit', params: null });
        await once(child, 'close');
      } catch (error) {
        child.stdin.end();
        if (child.exitCode === null) {
          child.kill();
          await once(child, 'close');
        }
        throw new Error(
          `${error instanceof Error ? error.message : String(error)}\n${stderr}`
        );
      } finally {
        fs.rmSync(workspace, { recursive: true, force: true });
      }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });

    await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh' &&
        event.documents === 2,
      'the routine catalog workspace analysis'
    );
    const contextualParse = client.events.find(event =>
      event.event === 'document-parse' &&
      event.pass === 'contextual' &&
      event.documentUri === uri
    ) ?? await waitForEvent(
      client.events,
      event => event.event === 'document-parse' &&
        event.pass === 'contextual' &&
        event.documentUri === uri,
      'the contextual routine parse'
    );
    assert.equal(contextualParse.routineNameCandidateChecks, 0);
    assert.equal(contextualParse.routineStatementsVisited, 0);
    assert.equal(contextualParse.routineVerificationStatus, 'not-requested');
    const baseParse = client.events.find(event =>
      event.event === 'document-parse' &&
      event.pass === 'base' &&
      event.documentUri === uri
    );
    assert.ok(baseParse);
    assert.equal(baseParse.routineStatementsVisited, 0);
    const aliasRefreshStartIndex = client.events.length;
    for (const [documentUri, documentSource] of [
      [openedUri, source],
      [libraryUri, librarySource]
    ]) {
      client.send({
        jsonrpc: '2.0',
        method: 'textDocument/didOpen',
        params: {
          textDocument: {
            uri: documentUri,
            languageId: 'portugues-puro',
            version: 1,
            text: documentSource
          }
        }
      });
    }

    const symbols = await client.request('textDocument/documentSymbol', {
      textDocument: { uri: openedUri }
    });
    assert.equal(symbols.error, undefined);
    assert.equal(symbols.result.length, 2);
    const aliasRefresh = await waitForEvent(
      client.events,
      event => event.event === 'workspace-refresh',
      'the workspace refresh for an equivalent file URI',
      aliasRefreshStartIndex
    );
    assert.equal(aliasRefresh.documents, 2);
    const callOffset = source.indexOf('Bar.');
    const position = {
      line: source.slice(0, callOffset).split('\n').length - 1,
      character: callOffset - source.lastIndexOf('\n', callOffset) - 1
    };
    const definitions = await client.request('textDocument/definition', {
      textDocument: { uri: openedUri },
      position
    });
    const definitionLocations = Array.isArray(definitions.result)
      ? definitions.result
      : definitions.result
        ? [definitions.result]
        : [];
    assert.ok(definitionLocations.some(location =>
      location.uri === libraryUri
    ));

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('returns current symbols for documents opened concurrently during startup', async () => {
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), 'pop-lsp-document-symbol-startup-')
  );
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'document-symbol-startup-test'
  };
  const diskSource = 'Uma declaracao antiga é um byte.';
  const documentSource = [
    'Um caractere é um byte.',
    'Uma pessoa é uma estrutura com um byte denominado idade.',
    'O usuário é uma pessoa.',
    'para que se conte usando um caractere denominado letra:',
    '  Retorne.'
  ].join('\n');
  const documentsToOpen = [16, 16384, 524288].map((paddingSize, documentIndex) => {
    const directory = path.join(workspace, `document-${documentIndex}`);
    fs.mkdirSync(directory);
    const filePath = path.join(directory, 'current.pop');
    writeWindows1252(filePath, diskSource);
    return {
      uri: pathToFileURL(filePath).toString(),
      text: [
        documentSource,
        `\\ ${'x'.repeat(paddingSize)}`
      ].join('\n')
    };
  });

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    { env: process.env, stdio: ['pipe', 'pipe', 'pipe'] }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: { workspace: { workspaceFolders: true } }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });

    for (const document of documentsToOpen) {
      client.send({
        jsonrpc: '2.0',
        method: 'textDocument/didOpen',
        params: {
          textDocument: {
            uri: document.uri,
            languageId: 'portugues-puro',
            version: 1,
            text: document.text
          }
        }
      });
    }

    const responses = await Promise.all(documentsToOpen.map(document =>
      client.request('textDocument/documentSymbol', {
        textDocument: { uri: document.uri }
      })
    ));
    for (const response of responses) {
      assert.equal(response.error, undefined, JSON.stringify(response));
      assert.ok(
        Array.isArray(response.result),
        `Expected symbols for document, got ${JSON.stringify(response)}`
      );
      assert.deepEqual(
        response.result.map(symbol => symbol.name),
        ['caractere', 'pessoa', 'usuário', 'conte usando']
      );
    }

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});

test('document symbols reflect edits and reopening the same URI', async () => {
  const workspace = fs.mkdtempSync(
    path.join(os.tmpdir(), 'pop-lsp-document-symbol-sync-')
  );
  const filePath = path.join(workspace, 'symbols.pop');
  const uri = pathToFileURL(filePath).toString();
  const workspaceFolder = {
    uri: pathToFileURL(workspace).toString(),
    name: 'document-symbol-sync-test'
  };
  const initialSource = [
    'Um caractere é um byte.',
    'Uma pessoa é uma estrutura com um byte denominado idade.',
    'O usuário é uma pessoa.'
  ].join('\n');
  const changedSource = [
    'Um caractere é um byte.',
    'Uma caixa é uma estrutura com um byte denominado largura.',
    'O desenho é uma caixa.'
  ].join('\n');
  const reopenedSource = [
    'Um caractere é um byte.',
    'Uma cor é uma estrutura com um byte denominado matiz.',
    'O tom é uma cor.'
  ].join('\n');
  writeWindows1252(filePath, initialSource);

  const child = spawn(
    process.execPath,
    [path.resolve(__dirname, '../out/server.js'), '--stdio'],
    { env: process.env, stdio: ['pipe', 'pipe', 'pipe'] }
  );
  const client = createLspClient(child, workspaceFolder);
  let stderr = '';
  child.stderr.on('data', data => {
    stderr += data.toString();
  });
  const openDocument = (version, text) => client.send({
    jsonrpc: '2.0',
    method: 'textDocument/didOpen',
    params: {
      textDocument: {
        uri,
        languageId: 'portugues-puro',
        version,
        text
      }
    }
  });
  const getSymbolNames = async () => {
    const response = await client.request('textDocument/documentSymbol', {
      textDocument: { uri }
    });
    assert.equal(response.error, undefined);
    return response.result.map(symbol => symbol.name);
  };

  try {
    const initialize = await client.request('initialize', {
      processId: process.pid,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
      capabilities: { workspace: { workspaceFolders: true } }
    });
    assert.ok(initialize.result);
    client.send({ jsonrpc: '2.0', method: 'initialized', params: {} });
    openDocument(1, initialSource);
    assert.deepEqual(await getSymbolNames(), [
      'caractere',
      'pessoa',
      'usuário'
    ]);

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didChange',
      params: {
        textDocument: { uri, version: 2 },
        contentChanges: [{ text: changedSource }]
      }
    });
    assert.deepEqual(await getSymbolNames(), [
      'caractere',
      'caixa',
      'desenho'
    ]);

    client.send({
      jsonrpc: '2.0',
      method: 'textDocument/didClose',
      params: { textDocument: { uri } }
    });
    writeWindows1252(filePath, reopenedSource);
    openDocument(1, reopenedSource);
    assert.deepEqual(await getSymbolNames(), ['caractere', 'cor', 'tom']);

    await client.request('shutdown', null);
    client.send({ jsonrpc: '2.0', method: 'exit', params: null });
    await once(child, 'close');
  } catch (error) {
    child.stdin.end();
    if (child.exitCode === null) {
      child.kill();
      await once(child, 'close');
    }
    throw new Error(
      `${error instanceof Error ? error.message : String(error)}\n${stderr}`
    );
  } finally {
    fs.rmSync(workspace, { recursive: true, force: true });
  }
});
