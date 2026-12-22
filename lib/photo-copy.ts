import type { RegionConfig } from './regions';

type Lang = RegionConfig['lang'];

interface PhotoCopy {
  title: string;
  close: string;
  previous: string;
  next: string;
  larger: string;
  smaller: string;
  /** On a photo in the page that opens large. */
  open: string;
  photo: (n: number, of: number) => string;
}

export const PHOTO_COPY: Record<Lang, PhotoCopy> = {
  en: { title: 'Photos', close: 'Close', previous: 'Previous photo', next: 'Next photo', larger: 'Zoom in', smaller: 'Zoom out', open: 'Open the photo larger', photo: (n, of) => `Photo ${n} of ${of}` },
  he: { title: 'תמונות', close: 'סגירה', previous: 'התמונה הקודמת', next: 'התמונה הבאה', larger: 'הגדלה', smaller: 'הקטנה', open: 'פתיחת התמונה בגדול', photo: (n, of) => `תמונה ${n} מתוך ${of}` },
  fr: { title: 'Photos', close: 'Fermer', previous: 'Photo précédente', next: 'Photo suivante', larger: 'Agrandir', smaller: 'Réduire', open: 'Ouvrir la photo en grand', photo: (n, of) => `Photo ${n} sur ${of}` },
  de: { title: 'Fotos', close: 'Schließen', previous: 'Vorheriges Foto', next: 'Nächstes Foto', larger: 'Vergrößern', smaller: 'Verkleinern', open: 'Foto groß öffnen', photo: (n, of) => `Foto ${n} von ${of}` },
  es: { title: 'Fotos', close: 'Cerrar', previous: 'Foto anterior', next: 'Foto siguiente', larger: 'Ampliar', smaller: 'Reducir', open: 'Abrir la foto en grande', photo: (n, of) => `Foto ${n} de ${of}` },
  it: { title: 'Foto', close: 'Chiudi', previous: 'Foto precedente', next: 'Foto successiva', larger: 'Ingrandisci', smaller: 'Riduci', open: 'Apri la foto in grande', photo: (n, of) => `Foto ${n} di ${of}` },
  ru: { title: 'Фотографии', close: 'Закрыть', previous: 'Предыдущее фото', next: 'Следующее фото', larger: 'Увеличить', smaller: 'Уменьшить', open: 'Открыть фото крупно', photo: (n, of) => `Фото ${n} из ${of}` },
};

export const photoCopy = (lang: string): PhotoCopy => PHOTO_COPY[lang as Lang] || PHOTO_COPY.en;
