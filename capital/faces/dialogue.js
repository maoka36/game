import calm from './art/eileen/face_calm.png?inline';
import smile from './art/eileen/face_smile.png?inline';

// Only ship expressions used by a scene. Actors without a portrait keep their text layout.
const cast = {
  eileen: { calm, smile },
};

export function dialoguePortrait(actor, expression) {
  const src = cast[actor]?.[expression];
  if (!src) return null;
  const image = new Image();
  image.alt = '';
  image.className = 'dialogue-portrait';
  image.dataset.actor = actor;
  image.dataset.expression = expression;
  image.src = src;
  return image;
}
