import { GridFSBucket, ObjectId } from 'mongodb';
import { Readable } from 'stream';

export async function uploadToGridFS(
  bucket: GridFSBucket,
  buffer: Buffer,
  filename: string,
  contentType: string,
): Promise<ObjectId> {
  return new Promise((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(filename, {
      metadata: { contentType },
    });

    const readable = Readable.from(buffer);

    readable
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => {
        resolve(uploadStream.id);
      });
  });
}
