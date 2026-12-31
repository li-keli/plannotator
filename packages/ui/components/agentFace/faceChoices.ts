/**
 * The faces an agent's mark can show: its own mark, the Glass colours (glassArt.ts), Transparent and Face (the
 * mascot). The picker (FaceFan.tsx) offers all of them; a click on the mark steps through the first cycle, as before.
 */

// The face ids are the Inbox's (core inbox-types.ts, "Agent faces": the server keeps each agent's face).
import { INBOX_AGENT_FACES, INBOX_GLASS_FACES, isInboxAgentFace, isInboxOwnFace, type InboxAgentFace, type InboxBuiltInFace, type InboxGlassFace, type InboxOwnFace } from '@plannotator/core/inbox-types';

/** The Glass colours, round the hue wheel: Black and Yellow keep the ids they were stored under (`glass`, `yellow`). */
export const GLASS_FACES = INBOX_GLASS_FACES;
export type GlassFace = InboxGlassFace;
/** A face: the agent's own mark, one of ours, or a picture the person uploaded (`own:<hash>`, "Your own…"). */
export type AgentFace = InboxAgentFace;
/** Our faces: the built-in pictures (faceArt.ts). */
export type OurFace = Exclude<InboxBuiltInFace, 'agent'>;
export type OwnFace = InboxOwnFace;
export const isOwnFace = isInboxOwnFace;

/** Every built-in face, in the picker's order. */
export const AGENT_FACES: readonly InboxBuiltInFace[] = INBOX_AGENT_FACES;

export const isAgentFace = isInboxAgentFace;

/** Each of our faces' name (a picker choice's accessible name). */
export const FACE_LABELS: Readonly<Record<OurFace, string>> = {
  glass: "黑色玻璃",
  'glass-red': "红色玻璃",
  'glass-orange': "橙色玻璃",
  yellow: "黄色玻璃",
  'glass-green': "绿色玻璃",
  'glass-teal': "青绿色玻璃",
  'glass-blue': "蓝色玻璃",
  'glass-purple': "紫色玻璃",
  'glass-pink': "粉色玻璃",
  'glass-ice': "冰色玻璃",
  transparent: "透明",
  totman: "面孔",
};
