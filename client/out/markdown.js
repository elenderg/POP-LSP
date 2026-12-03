"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createMarkdownExtension = createMarkdownExtension;
const promises_1 = require("node:fs/promises");
const path = require("node:path");
const vscode_oniguruma_1 = require("vscode-oniguruma");
const vscode_textmate_1 = require("vscode-textmate");
const scopeName = 'source.escopo.pop';
function escapeHtml(text) {
    return text.replace(/[&<>"']/g, character => {
        switch (character) {
            case '&':
                return '&amp;';
            case '<':
                return '&lt;';
            case '>':
                return '&gt;';
            case '"':
                return '&quot;';
            default:
                return '&#39;';
        }
    });
}
function tokenClass(scopes) {
    for (const scope of scopes.toReversed()) {
        if (scope.startsWith('comment')) {
            return 'comment';
        }
        if (scope.startsWith('string')) {
            return 'string';
        }
        if (scope.startsWith('constant.numeric')) {
            return 'number';
        }
        if (scope.startsWith('constant.language')) {
            return 'constant';
        }
        if (scope.startsWith('support.type')) {
            return 'type';
        }
        if (scope.startsWith('keyword') ||
            scope.startsWith('storage') ||
            scope.startsWith('invalid')) {
            return 'keyword';
        }
        if (scope.startsWith('variable') || scope.startsWith('entity.name')) {
            return 'variable';
        }
        if (scope.startsWith('punctuation')) {
            return 'punctuation';
        }
        if (scope.startsWith('markup.underline.link')) {
            return 'link';
        }
    }
    return undefined;
}
function highlight(grammar, code) {
    const lines = code.split(/\r?\n/);
    let state = null;
    const html = lines.map((line, lineIndex) => {
        const result = grammar.tokenizeLine(line, state);
        state = result.ruleStack;
        const tokens = result.tokens.map(token => {
            const text = escapeHtml(line.slice(token.startIndex, token.endIndex));
            const style = tokenClass(token.scopes);
            return style
                ? `<span class="pop-token pop-${style}">${text}</span>`
                : text;
        }).join('');
        return lineIndex < lines.length - 1 ? `${tokens}\n` : tokens;
    });
    return html.join('');
}
async function createMarkdownExtension(extensionPath) {
    const wasmPath = path.join(extensionPath, 'client', 'out', 'onig.wasm');
    const grammarPath = path.join(extensionPath, 'syntaxes', 'portugues-puro.tmLanguage.json');
    await (0, vscode_oniguruma_1.loadWASM)(await (0, promises_1.readFile)(wasmPath));
    const registry = new vscode_textmate_1.Registry({
        onigLib: Promise.resolve({ createOnigScanner: vscode_oniguruma_1.createOnigScanner, createOnigString: vscode_oniguruma_1.createOnigString }),
        loadGrammar: async (requestedScope) => {
            if (requestedScope !== scopeName) {
                return null;
            }
            return (0, vscode_textmate_1.parseRawGrammar)(await (0, promises_1.readFile)(grammarPath, 'utf8'), grammarPath);
        }
    });
    const grammar = await registry.loadGrammar(scopeName);
    if (!grammar) {
        throw new Error(`Could not load the Português Puro grammar: ${grammarPath}`);
    }
    return {
        extendMarkdownIt(markdown) {
            const originalHighlight = markdown.options.highlight;
            markdown.options.highlight = (code, language, attributes) => {
                if (language.trim().split(/\s+/, 1)[0]?.toLowerCase() === 'pop') {
                    return highlight(grammar, code);
                }
                return originalHighlight?.(code, language, attributes);
            };
            return markdown;
        }
    };
}
//# sourceMappingURL=markdown.js.map