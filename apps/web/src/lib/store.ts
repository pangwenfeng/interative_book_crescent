import "server-only";
import { randomBytes } from "node:crypto";
import type { Book } from "@/lib/book";
import type { GeneratedImage } from "@/lib/model-provider";

const BOOK_TTL_MS = 4 * 60 * 60 * 1000;
const MAX_BOOKS = 100;

type StoredBook = {
  book: Book;
  image?: GeneratedImage;
  expiresAt: number;
};

const globalForBooks = globalThis as typeof globalThis & {
  __crescentBooks?: Map<string, StoredBook>;
};

const books =
  globalForBooks.__crescentBooks ?? new Map<string, StoredBook>();
globalForBooks.__crescentBooks = books;

function removeExpiredBooks(now: number): void {
  for (const [id, stored] of books) {
    if (stored.expiresAt <= now) {
      books.delete(id);
    }
  }
}

export function saveBook(book: Book, image?: GeneratedImage): string {
  const now = Date.now();
  removeExpiredBooks(now);
  if (books.size >= MAX_BOOKS) {
    throw new Error("TEMPORARY_STORE_FULL");
  }

  const shareId = randomBytes(16).toString("base64url");
  books.set(shareId, { book, image, expiresAt: now + BOOK_TTL_MS });
  return shareId;
}

export function findBookImage(shareId: string): GeneratedImage | undefined {
  if (!findBook(shareId)) return undefined;
  return books.get(shareId)?.image;
}

export function findBook(shareId: string): Book | undefined {
  const stored = books.get(shareId);
  if (!stored) {
    return undefined;
  }
  if (stored.expiresAt <= Date.now()) {
    books.delete(shareId);
    return undefined;
  }
  return stored.book;
}
