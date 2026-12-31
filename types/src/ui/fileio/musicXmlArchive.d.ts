/**
 * Reads and writes compressed MusicXML (`.mxl`) files.  An `.mxl` file is a zip archive laid out as
 * the MusicXML standard says, the way Finale writes it:
 * - `mimetype`, first and not compressed, holding `application/vnd.recordare.musicxml`
 * - `META-INF/container.xml`, which names the score file (the root file)
 * - the score, a `.musicxml` file
 *
 * An archive can hold other files too, for example Finale puts a copy of each part in it, so the
 * score is the file the container names.
 * @category SuiFile
 */
export declare class SmoMusicXmlArchive {
    static readonly mimeType: string;
    static readonly rootMediaType: string;
    static readonly containerPath: string;
    /**
     * The container file that names the score
     * @param rootPath the path of the score file in the archive
     */
    static containerXml(rootPath: string): string;
    /**
     * A name for the score file in the archive, from the score's name.  Characters that some systems
     * don't allow in file names are left out.
     * @param scoreName the name of the score
     */
    static rootFileName(scoreName: string): string;
    /**
     * Make an `.mxl` file
     * @param xmlText the MusicXML score, as text
     * @param scoreName the name of the score, used for the score file in the archive
     * @returns the bytes of the `.mxl` file
     */
    static pack(xmlText: string, scoreName: string): Promise<Uint8Array>;
    /**
     * The path of the score file that a container file names
     * @param containerText the text of `META-INF/container.xml`
     * @returns the path, or null if the container doesn't name one
     */
    static rootPathFromContainer(containerText: string): string | null;
    /**
     * Read the score from an `.mxl` file
     * @param data the bytes of the file (or a binary string)
     * @returns the MusicXML text of the score
     * @throws Error with a message that can be shown to the user
     */
    static unpack(data: ArrayBuffer | Uint8Array | string): Promise<string>;
}
