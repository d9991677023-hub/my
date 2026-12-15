export type NoteType = 'text' | 'photo' | 'voice';

export interface Note {
  id: string;
  type: NoteType;
  content: string;
  tags: string[];
  dismissedTags?: string[];
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
  archived: boolean;
}

export interface Attachment {
  id: string;
  noteId: string;
  mimeType: string;
  blob: Blob;
  thumbnailBlob: Blob | null;
  size: number;
  durationSec?: number;
  createdAt: number;
}

export interface NoteWithAttachment {
  note: Note;
  attachment: Attachment | null;
}

export interface CreateNoteInput {
  id?: string;
  type?: NoteType;
  content: string;
  tags?: string[];
  dismissedTags?: string[];
  pinned?: boolean;
  createdAt?: number;
  updatedAt?: number;
  archived?: boolean;
}

export interface CreatePhotoNoteInput {
  content?: string;
  blob: Blob;
  thumbnailBlob: Blob;
  mimeType?: string;
  size?: number;
  tags?: string[];
  dismissedTags?: string[];
  pinned?: boolean;
  createdAt?: number;
}

export interface CreateVoiceNoteInput {
  content?: string;
  blob: Blob;
  mimeType: string;
  durationSec?: number;
  size?: number;
  tags?: string[];
  dismissedTags?: string[];
  pinned?: boolean;
  createdAt?: number;
}

export type UpdateNotePatch = Partial<
  Pick<
    Note,
    'content' | 'tags' | 'dismissedTags' | 'pinned' | 'archived' | 'type' | 'updatedAt'
  >
>;
