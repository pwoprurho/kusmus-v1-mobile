const fs = require('fs');
const https = require('https');
const path = require('path');

const url = 'https://huggingface.co/leliuga/all-MiniLM-L6-v2-GGUF/resolve/main/all-MiniLM-L6-v2.F16.gguf';
const dest = 'D:/models/all-MiniLM-L6-v2.F16.gguf';

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        // Handle redirects
        return resolve(download(res.headers.location, dest));
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`Failed to get '${url}' (${res.statusCode})`));
      }
      
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
      file.on('error', (err) => {
        fs.unlink(dest, () => reject(err));
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

download(url, dest).then(() => {
  console.log('Download complete:', dest);
  
  // Also copy to assets folder
  const assetsDest = 'c:/kusmus_AI/android/app/src/main/assets/all-MiniLM-L6-v2.F16.gguf';
  fs.copyFileSync(dest, assetsDest);
  console.log('Copied to assets:', assetsDest);
  
  // Copy whisper
  const whisperSrc = 'D:/models/ggml-tiny.bin';
  const whisperDest = 'c:/kusmus_AI/android/app/src/main/assets/ggml-tiny.bin';
  if (fs.existsSync(whisperSrc)) {
    fs.copyFileSync(whisperSrc, whisperDest);
    console.log('Copied whisper to assets:', whisperDest);
  } else {
    console.warn('Whisper model not found at', whisperSrc);
  }
}).catch(console.error);
