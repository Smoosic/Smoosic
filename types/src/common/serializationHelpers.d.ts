/**
 * @category serialization
 */
export class smoSerialize {
    static vexMerge(dest: any, src: any): void;
    static tryParseUnicode(text: any): any;
    static filteredMerge(attrs: any, src: any, dest: any): void;
    static get localScore(): string;
    static loadRemoteFile(path: any): void;
    static get tokenMap(): any;
    static get valueTokens(): any;
    static reverseMap(map: any): {};
    static get tokenValues(): {};
    static indentXml(xmlDoc: any): any;
    static prettifyXml(xmlDoc: any): any;
    static detokenize(json: any, dictionary: any): {};
    static incrementIdentifier(label: any): any;
    static jsonTokens(json: any): void;
    static serializedMerge(attrs: any, src: any, dest: any): void;
    /**
     * Only serialize non-default values.
     * @param {*} defaults - the class-defined defaults
     * @param {*} attrs - the list of attributes (untyped)
     * @param {*} src - the object we're serializing
     * @param {*} dest - the output json
     */
    static serializedMergeNonDefault(defaults: any, attrs: any, src: any, dest: any): void;
    /**
     * Enumerations are numbers in memory and names in a saved score.  Replace each enumerated
     * number in `params` with its name.  A number with no name is removed, so the default applies
     * when the score is loaded.
     * @param {*} params - serialized object, changed in place
     * @param {Record<string, Record<string, number>>} enums - for each attribute, the map of names to numbers
     * @returns params
     */
    static serializeEnums(params: any, enums: Record<string, Record<string, number>>): any;
    /**
     * The inverse of serializeEnums, used when a score is loaded.  A name becomes its number.  Scores
     * saved before names were used have numbers, which are kept; numbers saved as text ('1') become numbers.
     * Anything else is removed, so the default applies.
     * @param {*} params - constructor parameters, changed in place
     * @param {Record<string, Record<string, number>>} enums - for each attribute, the map of names to numbers
     * @returns params
     */
    static deserializeEnums(params: any, enums: Record<string, Record<string, number>>): any;
    /**
     * Correct values saved with the wrong type in older scores: where the default is a number,
     * a numeric string becomes a number; where it is a boolean, 'true' and 'false' become booleans.
     * Values that can't be converted are removed, so the default applies.  Call deserializeEnums
     * first, since enumeration names are strings whose defaults are numbers.
     * @param {*} params - constructor parameters, changed in place
     * @param {*} defaults - the class defaults, which give the expected types
     * @returns params
     */
    static coerceTypes(params: any, defaults: any): any;
    /**
     * Coordinates and offsets are saved as whole numbers.  Round the named attributes; if the rounded
     * value is the default, leave it out, since defaults are not saved.
     * @param {*} params - serialized object, changed in place
     * @param {string[]} attrs - the attributes to round
     * @param {*} defaults - optional class defaults
     * @returns params
     */
    static roundAttributes(params: any, attrs: string[], defaults: any): any;
    /**
     * The saved form of a font: family, size, weight and style.  Fonts copied from the score's
     * font list also carry name, purpose and custom, which don't belong to a single text, and very old
     * scores used pointSize for size.
     * @param {*} fontInfo - a font, possibly with extra properties
     * @returns a new object with only the font properties
     */
    static serializeFontInfo(fontInfo: any): {
        family: any;
        size: number;
        weight: any;
        style: any;
    };
    /**
     * Save `params.fontInfo` in its saved form (see serializeFontInfo), and leave it out if that is the
     * class default.  Call after serializedMergeNonDefault, which compares the font before it is cleaned up.
     * @param {*} params - serialized object, changed in place
     * @param {*} defaultFont - the class default font
     * @returns params
     */
    static serializeFontInfoNonDefault(params: any, defaultFont: any): any;
    static stringifyAttrs(attrs: any, obj: any): string;
    static printTranslate(_class: any): void;
}
