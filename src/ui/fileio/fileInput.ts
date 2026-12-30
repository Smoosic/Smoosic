// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoMusicXmlArchive } from './musicXmlArchive';
/**
 * @category SuiFile
 */
export class SuiFileInput {
  compressed: boolean = false;
  binary: boolean = false;
  value: any;
  event: any;
  /**
   * @param evt the change event of a file input
   * @param scoresAsBytes if true, read '.json' as well as '.smz' as bytes, so a score file can be
   * recognized by its contents rather than its name.  By default, only '.smz' (which is a zip, and
   * can't be read as text) is read as bytes.
   */
  constructor(evt: any, scoresAsBytes: boolean = false) {
    this.compressed = false;
    this.binary = false;
    this.value = null;
    this.event = evt;
    const name: string = evt.target.files[0].name.toLowerCase();
    if (name.endsWith('.mxl')) {
      this.compressed = true;
      this.binary = true;
    } else if (name.endsWith('.mid')) {
      this.binary = true;
    } else if (name.endsWith('.smz') || (scoresAsBytes && name.endsWith('.json'))) {
      this.binary = true;
    }
  }
  /**
   * Read the score out of an `.mxl` file: the file its container names
   */
  async _handleZip(): Promise<void> {
    this.value = await SmoMusicXmlArchive.unpack(this.value);
  }
  loadAsync() {
    const self = this;
    return new Promise<void>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (file) => {
        if (file === null || file.target === null || file.target.result === null) {
          reject(new Error('The file could not be read.'));
          return;
        }
        self.value = file.target.result;
        if (!self.compressed) {
          resolve();
        } else {
          // a damaged or empty archive rejects, so the caller can say so
          self._handleZip().then(() => {
            resolve();
          }, reject);
        }
      };
      reader.onerror = () => {
        reject(new Error('The file could not be read.'));
      };
      if (self.binary) {
        reader.readAsArrayBuffer(self.event.target.files[0])
      } else {
        reader.readAsText(self.event.target.files[0]);
      }
    });
  }
}
