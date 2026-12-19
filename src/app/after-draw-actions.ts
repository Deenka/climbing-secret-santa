"use server";

import { refresh } from "next/cache";
import { getUser } from "@/lib/auth/server";
import {
  addPhoto,
  answerQuestion,
  askQuestion,
  claimWish,
  deletePhoto,
  GIFT_STATUSES,
  revealDay,
  saveGuess,
  saveThanks,
  setGiftStatus,
  unclaimWish,
  type GiftStatus,
} from "@/lib/after-draw";
import { instagramPostCode } from "@/lib/instagram-post";

/** What the small after-draw forms get back: an error to show, or nothing. */
export type SmallResult = { error: string } | { ok: true } | null;

const isUuid = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value);
const text = (formData: FormData, name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);

async function signedIn() {
  const user = await getUser();
  return user ?? null;
}

/** A Santa asks the person they drew a question, anonymously. */
export async function askQuestionAction(dayId: string, _prev: SmallResult, formData: FormData): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId)) return { error: "That session doesn't exist." };
  const question = text(formData, "question", 300);
  if (question.length < 3) return { error: "Write a question first." };
  const result = await askQuestion(dayId, user.id, question);
  if (result === "toomany") return { error: "That's 10 questions. Let them answer a few first!" };
  if (result === "nomatch") return { error: "You don't have a match in this session." };
  refresh();
  return { ok: true };
}

/** The receiver answers a question from their Santa. */
export async function answerQuestionAction(questionId: string, _prev: SmallResult, formData: FormData): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(questionId)) return { error: "That question doesn't exist." };
  const answer = text(formData, "answer", 500);
  if (!answer) return { error: "Write an answer first." };
  if (!(await answerQuestion(questionId, user.id, answer))) return { error: "You can only answer questions asked of you." };
  refresh();
  return { ok: true };
}

/** "I'll get this" on the match's wishlist, or undo it. */
export async function claimWishAction(dayId: string, itemKey: string, claim: boolean): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId) || typeof itemKey !== "string" || !itemKey || itemKey.length > 200) return { error: "Something went wrong." };
  if (claim) {
    if (!(await claimWish(dayId, user.id, itemKey))) {
      refresh();
      return { error: "Another Santa is already getting that one." };
    }
  } else {
    await unclaimWish(dayId, user.id, itemKey);
  }
  refresh();
  return { ok: true };
}

/** The Santa marks their present: not yet, bought, or handed over. */
export async function giftStatusAction(dayId: string, status: GiftStatus): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId) || !GIFT_STATUSES.includes(status)) return { error: "Something went wrong." };
  if (!(await setGiftStatus(dayId, user.id, status))) return { error: "You don't have a match in this session." };
  refresh();
  return { ok: true };
}

/** A receiver guesses who their Santa is. */
export async function guessSantaAction(dayId: string, guessedId: string): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId) || typeof guessedId !== "string" || !guessedId) return { error: "Something went wrong." };
  if (!(await saveGuess(dayId, user.id, guessedId))) return { error: "Guessing is closed for this session." };
  refresh();
  return { ok: true };
}

/** The organizer reveals who was whose Santa. */
export async function revealAction(dayId: string): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId) || !(await revealDay(dayId, user.id))) return { error: "Only the organizer can reveal, after the draw." };
  refresh();
  return { ok: true };
}

/** The receiver thanks their Santa, after the reveal. */
export async function thanksAction(dayId: string, _prev: SmallResult, formData: FormData): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId)) return { error: "That session doesn't exist." };
  const thanks = text(formData, "thanks", 500);
  if (!thanks) return { error: "Write a few words first." };
  if (!(await saveThanks(dayId, user.id, thanks))) return { error: "You can thank your Santa once they're revealed." };
  refresh();
  return { ok: true };
}

// A resized JPEG as a data URL. The browser shrinks photos to about 1280px
// first; anything still bigger goes on Instagram and is linked instead.
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
const MAX_PHOTO = 1_800_000;

/** Adds a photo to a session's wall. */
export async function uploadPhotoAction(dayId: string, _prev: SmallResult, formData: FormData): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(dayId)) return { error: "That session doesn't exist." };
  const data = String(formData.get("photo") ?? "");
  const link = text(formData, "instagram", 300);
  let photo: { data: string } | { instagram: string };
  if (link) {
    const code = instagramPostCode(link);
    if (!code) return { error: "Paste a link to an Instagram post, like instagram.com/p/…" };
    photo = { instagram: code };
  } else {
    if (!data) return { error: "Pick a photo or paste an Instagram post link." };
    if (data.length > MAX_PHOTO) return { error: "That photo is too big. Post it on Instagram and paste the link instead." };
    if (!JPEG.test(data)) return { error: "That photo didn't work. Try another one." };
    photo = { data: data.slice(data.indexOf(",") + 1) };
  }
  const result = await addPhoto(dayId, user.id, text(formData, "caption", 140), photo);
  if (result === "denied") return { error: "Only people in this session can add photos." };
  if (result === "full") return { error: "This wall is full (40 photos)." };
  refresh();
  return { ok: true };
}

export async function deletePhotoAction(photoId: string): Promise<SmallResult> {
  const user = await signedIn();
  if (!user) return { error: "Sign in first." };
  if (!isUuid(photoId) || !(await deletePhoto(photoId, user.id))) return { error: "You can only remove your own photos." };
  refresh();
  return { ok: true };
}
