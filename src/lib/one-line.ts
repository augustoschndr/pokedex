/** A step title as the task form shows it: one step per line, so a break inside a title becomes a space. */
export const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
