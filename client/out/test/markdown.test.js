"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const assert = require("assert");
const path = require("node:path");
const markdown_1 = require("../markdown");
suite('Português Puro Markdown preview', () => {
    test('Highlights POP fences with the language grammar and escapes source text', async () => {
        const extension = await (0, markdown_1.createMarkdownExtension)(path.resolve(__dirname, '../../../'));
        let fallbackCalls = 0;
        const markdown = {
            options: {
                highlight: () => {
                    fallbackCalls += 1;
                    return 'fallback';
                }
            }
        };
        extension.extendMarkdownIt(markdown);
        const html = markdown.options.highlight('Retorne 42.', 'PoP', '');
        assert.match(html ?? '', /pop-keyword/);
        assert.match(html ?? '', /pop-number/);
        const escaped = markdown.options.highlight("\"<script>\"", 'pop', '');
        assert.match(escaped ?? '', /&lt;script&gt;/);
        assert.doesNotMatch(escaped ?? '', /<script>/);
        assert.equal(markdown.options.highlight('code', 'javascript', ''), 'fallback');
        assert.equal(fallbackCalls, 1);
    });
});
//# sourceMappingURL=markdown.test.js.map