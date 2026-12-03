export interface MarkdownIt {
    options: {
        highlight?: (code: string, language: string, attributes: string) => string | null | undefined;
    };
}
export interface MarkdownItExtension {
    extendMarkdownIt(markdown: MarkdownIt): MarkdownIt;
}
export declare function createMarkdownExtension(extensionPath: string): Promise<MarkdownItExtension>;
