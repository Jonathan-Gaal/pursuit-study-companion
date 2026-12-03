/** Keep Markdown blocks intact, including fenced code, while bounding provider input. */
export function markdownChunks(source: string, target = 6000): string[] {
  const chunks: string[] = [];
  let buffer = "";
  let fence = "";
  for (const line of source.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const marker = /^\s{0,3}(`{3,}|~{3,})/.exec(line)?.[1];
    if (marker) {
      if (!fence) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length)
        fence = "";
    }
    buffer += line;
    if (!fence && !line.trim() && buffer.length >= target) {
      chunks.push(buffer);
      buffer = "";
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}
