export interface GlyphExtent {
    xMin: number;
    xMax: number;
    ha: number;
}
export interface ChordGlyphMetrics {
    leftSideBearing: number;
    advanceWidth: number;
    yOffset: number;
    scale?: number;
}
export interface FontGlyphTable {
    resolution: number;
    glyphs: Record<string, GlyphExtent>;
    chordSymbol: {
        global: Record<string, unknown>;
        glyphs: Record<string, ChordGlyphMetrics>;
    };
}
export declare const glyphTables: Record<string, FontGlyphTable>;
