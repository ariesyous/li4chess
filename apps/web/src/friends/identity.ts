import { sha256 } from "@li4chess/protocol";
import { ROOM_ID, secret, VERSION } from "./protocol.js";

const hex = (bytes: Uint8Array) => Array.from(bytes, n => n.toString(16).padStart(2, "0")).join("");
const bytes = (value: string) => Uint8Array.from(value.match(/../g)!, pair => parseInt(pair, 16));
const curve = { name: "ECDSA", namedCurve: "P-256" };
const signing = { name: "ECDSA", hash: "SHA-256" };
const challenge = (room: string, nonce: string) => new TextEncoder().encode([VERSION, room, nonce].join(" "));
export const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export interface HostIdentity { room: string; publicKey: string; privateKey: JsonWebKey }
export async function createIdentity(): Promise<HostIdentity> {
  const pair = await crypto.subtle.generateKey(curve, true, ["sign", "verify"]);
  const publicKey = hex(new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey)));
  return { room: await address(publicKey), publicKey, privateKey: await crypto.subtle.exportKey("jwk", pair.privateKey) };
}
async function address(publicKey: string) { return "li4f1-" + (await sha256(publicKey)).slice(7); }
export async function prove(host: HostIdentity, nonce: string) {
  const key = await crypto.subtle.importKey("jwk", host.privateKey, curve, false, ["sign"]);
  return hex(new Uint8Array(await crypto.subtle.sign(signing, key, challenge(host.room, nonce))));
}
export async function verifyHost(room: string, nonce: string, publicKey: string, signature: string) {
  if (room !== await address(publicKey)) return false;
  const key = await crypto.subtle.importKey("raw", bytes(publicKey), curve, false, ["verify"]);
  return crypto.subtle.verify(signing, key, bytes(signature), challenge(room, nonce));
}
export function guestToken(room: string): string {
  const key = "li4chess.friend-seat.v1." + room;
  const previous = localStorage.getItem(key);
  if (previous !== null) {
    if (!secret(previous)) throw Error("The stored seat credential could not be read.");
    return previous;
  }
  const token = randomToken();
  localStorage.setItem(key, token);
  return token;
}
export function inviteRoom(input: string): string | null {
  try {
    const hash = new URL(input, location.href).hash;
    const room = new URLSearchParams(hash.slice(1)).get("room");
    return room && ROOM_ID.test(room) ? room : null;
  } catch { return null; }
}
export function inviteLink(room: string) {
  const url = new URL(import.meta.env.BASE_URL + "friends/", location.origin);
  url.hash = new URLSearchParams({ room }).toString();
  return url.href;
}
