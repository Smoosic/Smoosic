// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.

declare var JSZip: any;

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
export class SmoMusicXmlArchive {
  static readonly mimeType: string = 'application/vnd.recordare.musicxml';
  static readonly rootMediaType: string = 'application/vnd.recordare.musicxml+xml';
  static readonly containerPath: string = 'META-INF/container.xml';

  /**
   * The container file that names the score
   * @param rootPath the path of the score file in the archive
   */
  static containerXml(rootPath: string): string {
    const escaped = rootPath.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<container>\n' +
      '  <rootfiles>\n' +
      `    <rootfile full-path="${escaped}" media-type="${SmoMusicXmlArchive.rootMediaType}"/>\n` +
      '  </rootfiles>\n' +
      '</container>\n';
  }

  /**
   * A name for the score file in the archive, from the score's name.  Characters that some systems
   * don't allow in file names are left out.
   * @param scoreName the name of the score
   */
  static rootFileName(scoreName: string): string {
    const base = (scoreName ?? '').replace(/[\\/:*?"<>|]/g, '').trim();
    return (base.length ? base : 'score') + '.musicxml';
  }

  /**
   * Make an `.mxl` file
   * @param xmlText the MusicXML score, as text
   * @param scoreName the name of the score, used for the score file in the archive
   * @returns the bytes of the `.mxl` file
   */
  static async pack(xmlText: string, scoreName: string): Promise<Uint8Array> {
    const rootPath = SmoMusicXmlArchive.rootFileName(scoreName);
    const zip = new JSZip();
    // the mimetype comes first and is stored, so programs can recognize the file from its start
    zip.file('mimetype', SmoMusicXmlArchive.mimeType, { compression: 'STORE' });
    zip.file(SmoMusicXmlArchive.containerPath, SmoMusicXmlArchive.containerXml(rootPath),
      { compression: 'DEFLATE' });
    zip.file(rootPath, xmlText, { compression: 'DEFLATE', compressionOptions: { level: 9 } });
    return await zip.generateAsync({ type: 'uint8array', mimeType: SmoMusicXmlArchive.mimeType });
  }

  /**
   * The path of the score file that a container file names
   * @param containerText the text of `META-INF/container.xml`
   * @returns the path, or null if the container doesn't name one
   */
  static rootPathFromContainer(containerText: string): string | null {
    const doc = new DOMParser().parseFromString(containerText, 'text/xml');
    const rootFiles = [...doc.getElementsByTagName('rootfile')];
    // the first root file is the score; others may be other renditions (a PDF, for example)
    const musicXml = rootFiles.find((rf) => {
      const mediaType = rf.getAttribute('media-type');
      return !mediaType || mediaType === SmoMusicXmlArchive.rootMediaType;
    });
    return musicXml?.getAttribute('full-path') ?? null;
  }

  /**
   * Read the score from an `.mxl` file
   * @param data the bytes of the file (or a binary string)
   * @returns the MusicXML text of the score
   * @throws Error with a message that can be shown to the user
   */
  static async unpack(data: ArrayBuffer | Uint8Array | string): Promise<string> {
    let zip: any;
    try {
      zip = await JSZip.loadAsync(data);
    } catch (e) {
      throw new Error('The file is not a compressed MusicXML file, or it is damaged.');
    }
    let rootPath: string | null = null;
    const container = zip.file(SmoMusicXmlArchive.containerPath);
    if (container) {
      rootPath = SmoMusicXmlArchive.rootPathFromContainer(await container.async('text'));
    }
    if (!rootPath || !zip.file(rootPath)) {
      // no container: take the first MusicXML file that isn't in META-INF
      rootPath = Object.keys(zip.files).find((name) => !zip.files[name].dir &&
        !name.startsWith('META-INF') && /\.(xml|musicxml)$/i.test(name)) ?? null;
    }
    if (!rootPath) {
      throw new Error('The compressed MusicXML file does not contain a score.');
    }
    return await zip.file(rootPath).async('text');
  }
}
