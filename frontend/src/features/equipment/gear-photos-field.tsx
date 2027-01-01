import { MAX_GEAR_PHOTOS, PHOTO_TYPES, type UploadedPhoto } from '@star-night/shared';
import { type ChangeEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { GearPhoto } from './gear-photo';
import { uploadPhoto } from './upload-photo';

interface GearPhotosFieldProps {
  photos: UploadedPhoto[];
  /** Gets a function, because an upload can end after another change. */
  onChange: (update: (photos: UploadedPhoto[]) => UploadedPhoto[]) => void;
  uploading: boolean;
  onUploading: (uploading: boolean) => void;
  error?: string;
}

export function GearPhotosField({
  photos,
  onChange,
  uploading,
  onUploading,
  error,
}: GearPhotosFieldProps) {
  const id = useId();
  const [uploadError, setUploadError] = useState<string>();
  const message = uploadError ?? error;

  const upload = async ({ currentTarget: input }: ChangeEvent<HTMLInputElement>) => {
    const files = [...(input.files ?? [])];
    // So the same file can be chosen again after a problem.
    input.value = '';
    setUploadError(undefined);
    if (photos.length + files.length > MAX_GEAR_PHOTOS) {
      setUploadError(`Use at most ${MAX_GEAR_PHOTOS} photos`);
      return;
    }
    onUploading(true);
    try {
      for (const file of files) {
        const photo = await uploadPhoto(file);
        onChange((current) => [...current, photo]);
      }
    } catch (problem) {
      setUploadError(problem instanceof Error ? problem.message : 'The upload did not work');
    } finally {
      onUploading(false);
    }
  };

  return (
    <Field data-invalid={Boolean(message)}>
      <FieldLabel htmlFor={id}>Photos</FieldLabel>
      {photos.length > 0 && (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li key={photo.fileId} className="grid content-start gap-2">
              <div className="relative aspect-4/3 overflow-hidden rounded-lg">
                <GearPhoto url={photo.url} alt={`Photo ${index + 1}`} />
              </div>
              <div className="flex flex-wrap gap-2">
                {index > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      onChange((all) => [
                        photo,
                        ...all.filter(({ fileId }) => fileId !== photo.fileId),
                      ])
                    }
                  >
                    Show first<span className="sr-only">: photo {index + 1}</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    onChange((all) => all.filter(({ fileId }) => fileId !== photo.fileId))
                  }
                >
                  Remove<span className="sr-only"> photo {index + 1}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Input
        id={id}
        type="file"
        multiple
        accept={PHOTO_TYPES.join(',')}
        disabled={uploading}
        onChange={upload}
        aria-invalid={Boolean(message)}
        aria-describedby={`${id}-note`}
        className="py-2"
      />
      {message ? (
        <FieldError id={`${id}-note`}>{message}</FieldError>
      ) : (
        <FieldDescription id={`${id}-note`} role="status">
          {uploading
            ? 'Uploading'
            : 'JPG, PNG or WebP, up to 5 MB each. The first photo is the one in the list.'}
        </FieldDescription>
      )}
    </Field>
  );
}
