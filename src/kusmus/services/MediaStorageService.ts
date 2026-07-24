/**
 * KUSMUS V1.0 — Media Storage Service
 * Manages user-accessible directories under \Internal shared storage\Android\media\org.kusmus\
 * for plots, images, pdfs, documents, audio, and presentations created or edited by the agent.
 */
import * as RNFS from '@dr.pogodin/react-native-fs';

export const MEDIA_ROOT_PATH = '/storage/emulated/0/Android/media/org.kusmus';

export const MEDIA_DIRS = {
  plots: `${MEDIA_ROOT_PATH}/plots`,
  images: `${MEDIA_ROOT_PATH}/images`,
  documents: `${MEDIA_ROOT_PATH}/documents`,
  pdfs: `${MEDIA_ROOT_PATH}/pdfs`,
  audio: `${MEDIA_ROOT_PATH}/audio`,
  presentations: `${MEDIA_ROOT_PATH}/presentations`,
};

class MediaStorageService {
  /**
   * Initializes all user-accessible media directories under Android/media/org.kusmus
   */
  async initMediaDirectories(): Promise<void> {
    try {
      for (const dirPath of Object.values(MEDIA_DIRS)) {
        const exists = await RNFS.exists(dirPath);
        if (!exists) {
          await RNFS.mkdir(dirPath);
        }
      }
      console.log('[MediaStorageService] All media directories initialized successfully at:', MEDIA_ROOT_PATH);
    } catch (error) {
      console.warn('[MediaStorageService] Failed to initialize media directories:', error);
    }
  }

  /**
   * Returns the designated target directory based on file extension
   */
  getDirectoryForFileType(fileExtension: string): string {
    const ext = fileExtension.toLowerCase().replace('.', '');
    switch (ext) {
      case 'png':
      case 'jpg':
      case 'jpeg':
      case 'gif':
      case 'webp':
      case 'bmp':
        return MEDIA_DIRS.images;
      case 'pdf':
        return MEDIA_DIRS.pdfs;
      case 'ppt':
      case 'pptx':
        return MEDIA_DIRS.presentations;
      case 'mp3':
      case 'wav':
      case 'm4a':
      case 'aac':
      case 'ogg':
      case 'flac':
        return MEDIA_DIRS.audio;
      case 'doc':
      case 'docx':
      case 'txt':
      case 'csv':
      case 'xlsx':
      case 'json':
      case 'md':
        return MEDIA_DIRS.documents;
      default:
        return MEDIA_DIRS.documents;
    }
  }
}

export const mediaStorageService = new MediaStorageService();
