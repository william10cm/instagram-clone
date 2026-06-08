// The upload page: choose a photo, preview it, add a caption, and post.
// Because we are sending a file, we use FormData instead of JSON.

import { useState } from 'react';
import type { FormEvent, ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import type { Post } from '../types';
import './UploadPage.css';

export default function UploadPage() {
  const navigate = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // When the user picks a file, remember it and build a local preview URL
  // so they can see the image before uploading.
  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    setFile(selected);
    setPreviewUrl(selected ? URL.createObjectURL(selected) : '');
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');

    if (!file) {
      setError('Please choose a photo first.');
      return;
    }

    // FormData lets us send the file and caption together as multipart data,
    // which is what our backend's upload route expects. The field names
    // ("image" and "caption") must match the backend.
    const formData = new FormData();
    formData.append('image', file);
    formData.append('caption', caption);

    setSubmitting(true);
    try {
      await api<Post>('/posts', { method: 'POST', body: formData });
      navigate('/'); // back to the feed to see the new post
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
      setSubmitting(false);
    }
  }

  return (
    <div className="upload">
      <h1 className="upload-title">New post</h1>

      <form className="upload-form" onSubmit={handleSubmit}>
        {error && <p className="upload-error">{error}</p>}

        <label className="upload-file">
          Choose a photo
          <input type="file" accept="image/*" onChange={handleFileChange} />
        </label>

        {/* Show a preview once a file is selected. */}
        {previewUrl && (
          <img className="upload-preview" src={previewUrl} alt="Preview" />
        )}

        <label className="upload-label">
          Caption
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Write a caption..."
            rows={3}
          />
        </label>

        <button type="submit" className="upload-button" disabled={submitting}>
          {submitting ? 'Posting...' : 'Share'}
        </button>
      </form>
    </div>
  );
}
